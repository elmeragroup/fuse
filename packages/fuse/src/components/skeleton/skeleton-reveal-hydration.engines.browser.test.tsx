// Unit under test: a SkeletonReveal skeleton in server HTML, hydrated. Oracle: React's own report
// of a mismatch, a recoverable error or a console error, and the parsed markup. The server cannot
// nest a form, so a served skeleton keeps its ghost in place where a client skeleton draws it in a
// form of its own.
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";

import "../../../dist/styles.css";
import { nextFrames } from "../../../test/animation-frames";
import { SkeletonReveal } from "./skeleton-reveal";

it("hydrates a served skeleton inside a form with its ghost in place", async () => {
  const element = (
    <form aria-label="Plans">
      <SkeletonReveal loading label="Henter">
        <input type="radio" name="plan" value="sample" defaultChecked aria-label="Sample plan" />
      </SkeletonReveal>
    </form>
  );
  const host = document.createElement("div");
  host.innerHTML = renderToString(element);
  document.body.append(host);
  const recover = vi.fn();
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const root = hydrateRoot(host, element, { onRecoverableError: recover });
  try {
    await nextFrames(2);
    expect(recover).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(host.querySelectorAll("form")).toHaveLength(1);
    expect(host.querySelector('[data-slot="skeleton-reveal-ghost"] input')).not.toBeNull();
  } finally {
    root.unmount();
    host.remove();
    consoleError.mockRestore();
  }
});
