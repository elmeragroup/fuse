import { describe, expect, it } from "vitest";

import { render } from "../../test/browser-render";
import { CaughtError, caughtError } from "../../test/caught-error";
import { LocaleProvider, useLocale } from "./locale-context";

function LocaleProbe() {
  return <span>{useLocale().locale}</span>;
}

describe("LocaleProvider", () => {
  it("returns the provided locale and throws outside the provider", () => {
    const { host, rerender } = render(
      <CaughtError>
        <LocaleProbe />
      </CaughtError>
    );
    expect(caughtError().message).toBe("useLocale must be used within LocaleProvider");

    rerender(
      <LocaleProvider locale="nb-NO">
        <LocaleProbe />
      </LocaleProvider>
    );
    expect(host.textContent).toBe("nb-NO");
  });

  it("keeps the context value stable across rerenders with the same locale", () => {
    const seen: object[] = [];
    function StabilityProbe() {
      seen.push(useLocale());
      return null;
    }

    const { rerender } = render(
      <LocaleProvider locale="sv-SE">
        <StabilityProbe />
      </LocaleProvider>
    );
    rerender(
      <LocaleProvider locale="sv-SE">
        <StabilityProbe />
      </LocaleProvider>
    );
    expect(seen).toHaveLength(2);
    expect(seen[0]).toBe(seen[1]);
  });

  it("shares the host's time zone, and throws a RangeError for a name that isn't an IANA zone", () => {
    function ZoneProbe() {
      return <span>{useLocale().timeZone ?? "no zone"}</span>;
    }

    const { host, rerender } = render(
      <LocaleProvider locale="nb-NO">
        <ZoneProbe />
      </LocaleProvider>
    );
    expect(host.textContent).toBe("no zone");

    rerender(
      <LocaleProvider locale="nb-NO" timeZone="Europe/Oslo">
        <ZoneProbe />
      </LocaleProvider>
    );
    expect(host.textContent).toBe("Europe/Oslo");

    rerender(
      <CaughtError>
        <LocaleProvider locale="nb-NO" timeZone="Europe/Olso">
          <ZoneProbe />
        </LocaleProvider>
      </CaughtError>
    );
    expect(caughtError().name).toBe("RangeError");
  });
});
