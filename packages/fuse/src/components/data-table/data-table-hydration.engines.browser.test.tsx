// A weighted DataTable's first paint and hydration, in Chromium and WebKit. Unit under test:
// `table.Content` with `columnWeights`, from server HTML to the hydrated layout. Oracles: CSS `fr`
// arithmetic by hand, beside the 80px Ticket column the rest of an 800px or a 1200px box splits
// 12:3, and the table's 240px minimum, Subject's 120px `minSize` at 150px of share space beside
// Status's 32px handle floor at 160px; and React's hydration contract, no recoverable error and no
// width change.
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import "../../../dist/styles.css";
import { WeightedTicketTable } from "../../../test/data-table-fixtures";
import { withLocale } from "../../../test/locale-matrix";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function Fixture() {
  return withLocale("en-US", <WeightedTicketTable />);
}

/** The Ticket, Subject and Status header widths. */
function headerWidths(host: HTMLElement): number[] {
  return [...host.querySelectorAll("thead th")].map((cell) => cell.getBoundingClientRect().width);
}

/** A box `width` px wide holding `markup`, before any script runs. */
function serverBox(markup: string, width: number): HTMLElement {
  const host = document.createElement("div");
  host.style.width = `${String(width)}px`;
  host.innerHTML = markup;
  document.body.append(host);
  cleanups.push(() => {
    host.remove();
  });
  return host;
}

describe("DataTable weighted hydration", () => {
  it("paints the server's weighted widths at any box width and keeps them through hydration", async () => {
    const markup = renderToString(<Fixture />);
    // The same markup fills both boxes by weight, so the shares come from the server.
    expect(headerWidths(serverBox(markup, 1200))).toEqual([80, 896, 224]);
    const host = serverBox(markup, 800);
    expect(headerWidths(host)).toEqual([80, 576, 144]);
    const table = host.querySelector("table");
    if (table === null) {
      throw new Error("expected the server-rendered table");
    }
    expect(getComputedStyle(table).minWidth).toBe("240px");

    const errors: unknown[] = [];
    const root = hydrateRoot(host, <Fixture />, {
      onRecoverableError: (error) => {
        errors.push(error);
      },
    });
    cleanups.unshift(() => {
      root.unmount();
    });

    // The Subject handle announces its measured width once hydration has run its effects.
    const subject = host.querySelector("[aria-label='Resize Subject column']");
    await expect.poll(() => subject?.getAttribute("aria-valuenow")).toBe("576");
    expect(errors).toEqual([]);
    expect(headerWidths(host)).toEqual([80, 576, 144]);
  });
});
