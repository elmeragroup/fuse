import type { ReactElement } from "react";

// The DataTable's engine-sensitive output in Chromium and WebKit: its date cells' text, and a weighted
// table's first paint and hydration.
//
// The engines write different spaces for the same date, such as U+202F, U+0020 or U+00A0 before the
// en-US day period, and the cells must map them to one space for a server in Node and a browser in
// any engine to render the same text.
//
// A weighted DataTable's first paint and hydration. Unit under test:
// `table.Content` and `DataTable.Root` with `columnWeights`, from server HTML to the hydrated
// layout. Oracles: CSS `fr` arithmetic with per-column bounds by hand, as each case's comment works
// out, and React's hydration contract, no recoverable error and no width change.
import {
  columnResizingFeature,
  columnSizingFeature,
  createColumnHelper,
  rowPaginationFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";

import { formatDateCell } from "@elmeragroup/fuse-core/components/data-table/data-table-format";

import "../../../dist/styles.css";
import { WeightedTicketTable } from "../../../test/data-table-fixtures";
import { saveFailure } from "../../../test/failure-capture";
import { withLocale } from "../../../test/locale-matrix";
import { whilePointerPressed } from "../../../test/pointer-press";
import { DataTable } from "./index";

const cleanups: Array<() => void> = [];

afterEach(async ({ task }) => {
  await saveFailure(task);
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function Fixture() {
  return withLocale("en-US", <WeightedTicketTable />);
}

/** The header cell widths, left to right, to a tenth of a px. */
function headerWidths(host: HTMLElement): number[] {
  return [...host.querySelectorAll("thead th")].map(
    (cell) => Math.round(cell.getBoundingClientRect().width * 10) / 10
  );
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
  // Beside the 80px Ticket column the rest of an 800px or a 1200px box splits 12:3, and the table's
  // minimum is 232px, Ticket's 80px beside Subject's 120px `minSize` and Status's 32px handle floor.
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
    expect(getComputedStyle(table).minWidth).toBe("232px");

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

// The issue #1315 table. Ticket is 96px and Status 120px, so 216px are fixed. Subject is `12fr`
// with a `minSize` of 160 and Channel `3fr` with a `minSize` of 80, so every column fits at 456px.
type BoundsTicket = {
  readonly id: number;
  readonly subject: string;
  readonly status: string;
  readonly channel: string;
};

const BOUNDS_TICKETS: BoundsTicket[] = [
  { id: 101, subject: "Invoice copy", status: "Open", channel: "Email" },
];

// With `columnSizingFeature` alone, the table's atoms share no property with the optional pagination
// atom `DataTable.Body` reads, and TypeScript rejects the table as a weak type match.
const boundsFeatures = tableFeatures({ columnSizingFeature, columnResizingFeature, rowPaginationFeature });
const boundsColumns = createColumnHelper<typeof boundsFeatures, BoundsTicket>();

// The handle announces Subject's measured width once hydration has run its effects. Before that it
// announces TanStack's 240px `size`, which no case's layout gives Subject, so a measured value shows
// that hydration ran.
const subjectColumn = boundsColumns.accessor("subject", {
  header: ({ header }) => (
    <>
      Subject
      <DataTable.ResizeHandle header={header} columnName="Subject" />
    </>
  ),
  size: 240,
  minSize: 160,
});

/** Props for `BoundsTable`: Subject's and Channel's `maxSize`, TanStack's no-maximum by default. */
type BoundsTableProps = { readonly subjectMax?: number; readonly channelMax?: number };

function BoundsTable({
  subjectMax = Number.MAX_SAFE_INTEGER,
  channelMax = Number.MAX_SAFE_INTEGER,
}: BoundsTableProps): ReactElement {
  const columns = boundsColumns.columns([
    boundsColumns.accessor("id", { header: "Ticket", size: 96 }),
    { ...subjectColumn, maxSize: subjectMax },
    boundsColumns.accessor("status", { header: "Status", size: 120 }),
    boundsColumns.accessor("channel", { header: "Channel", minSize: 80, maxSize: channelMax }),
  ]);
  const table = useTable({ features: boundsFeatures, columns, data: BOUNDS_TICKETS }, () => ({}));
  return withLocale(
    "en-US",
    <DataTable.Root table={table} columnWeights={{ subject: 12, channel: 3 }} aria-label="Tickets">
      <DataTable.Header table={table} />
      <DataTable.Body table={table} />
    </DataTable.Root>
  );
}

/** The table's viewport in `host`. */
function viewportOf(host: HTMLElement): HTMLElement {
  const viewport = host.querySelector<HTMLElement>("[data-slot=table-viewport]");
  if (viewport === null) {
    throw new Error("expected the table's viewport");
  }
  return viewport;
}

/** How far the table scrolls sideways in its viewport, in px. */
function overflow(host: HTMLElement): number {
  const viewport = viewportOf(host);
  return viewport.scrollWidth - viewport.clientWidth;
}

describe("DataTable weighted column bounds", () => {
  // In a 600px box the 384px of share space split 12:3 would give Channel 76.8px, so Channel holds
  // 80px and Subject takes the other 304px.
  it("fits a 600px box with each column at or above its minSize, and keeps the widths through hydration", async () => {
    const host = serverBox(renderToString(<BoundsTable />), 600);
    expect(headerWidths(host)).toEqual([96, 304, 120, 80]);
    expect(overflow(host)).toBe(0);

    const errors: unknown[] = [];
    const root = hydrateRoot(host, <BoundsTable />, {
      onRecoverableError: (error) => {
        errors.push(error);
      },
    });
    cleanups.unshift(() => {
      root.unmount();
    });
    const subject = host.querySelector("[aria-label='Resize Subject column']");
    await expect.poll(() => subject?.getAttribute("aria-valuenow")).toBe("304");
    expect(errors).toEqual([]);
    expect(headerWidths(host)).toEqual([96, 304, 120, 80]);
    expect(overflow(host)).toBe(0);
  });

  // In 1000px the 784px of share space split 12:3, 627.2 and 156.8. At 456px every column sits at
  // its minimum, and a 400px box scrolls.
  it("splits by weight inside the bounds, sits at the minimums at 456px and scrolls below them", () => {
    const markup = renderToString(<BoundsTable />);
    const wide = serverBox(markup, 1000);
    expect(headerWidths(wide)).toEqual([96, 627.2, 120, 156.8]);
    expect(overflow(wide)).toBe(0);
    const exact = serverBox(markup, 456);
    expect(headerWidths(exact)).toEqual([96, 160, 120, 80]);
    expect(overflow(exact)).toBe(0);
    const narrow = serverBox(markup, 400);
    expect(headerWidths(narrow)).toEqual([96, 160, 120, 80]);
    expect(overflow(narrow)).toBeGreaterThan(0);
  });

  // Every weighted column at its maximum, 96 + 400 + 120 + 100 = 716px, short of the box.
  it("stops at the sum of the maximums when every weighted column is capped", () => {
    const host = serverBox(renderToString(<BoundsTable subjectMax={400} channelMax={100} />), 1000);
    const widths = headerWidths(host);
    expect(widths).toEqual([96, 400, 120, 100]);
    const table = host.querySelector("table")?.getBoundingClientRect().width;
    expect(table).toBe(widths.reduce((sum, width) => sum + width, 0));
    expect(table).toBeLessThan(host.getBoundingClientRect().width);
  });
});

/** A wide box whose child `host` sizes to its content, holding `markup` before any script runs. */
function shrinkToFitBox(markup: string, host: "inline-block" | "grid auto track"): HTMLElement {
  const box = serverBox("", 1000);
  const inner = document.createElement("div");
  if (host === "inline-block") {
    inner.style.display = "inline-block";
    box.append(inner);
  } else {
    box.style.display = "grid";
    box.style.gridTemplateColumns = "auto 1fr";
    box.append(inner, document.createElement("div"));
  }
  inner.innerHTML = markup;
  return inner;
}

describe("DataTable weighted table in a host that sizes to its content", () => {
  // A host that sizes to its content takes the table's minimum, 96 + 160 + 120 + 80 = 456px, so
  // every column sits at its minimum and nothing scrolls. A 32px root doubles every bound and the
  // minimum with them.
  it.each([
    { host: "inline-block", root: 16, minimums: [96, 160, 120, 80] },
    { host: "grid auto track", root: 16, minimums: [96, 160, 120, 80] },
    { host: "inline-block", root: 32, minimums: [192, 320, 240, 160] },
  ] as const)(
    "is as wide as its minimum in an auto-width $host at a $root px root",
    ({ host, root, minimums }) => {
      document.documentElement.style.fontSize = `${String(root)}px`;
      cleanups.push(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      const inner = shrinkToFitBox(renderToString(<BoundsTable />), host);
      const widths = headerWidths(inner);
      expect(widths).toEqual(minimums);
      expect(viewportOf(inner).clientWidth).toBe(widths.reduce((sum, width) => sum + width, 0));
      expect(inner.querySelector("table")?.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(overflow(inner)).toBe(0);
    }
  );
});

describe("DataTable weighted drag in a host that sizes to its content", () => {
  // The auto-width inline-block host takes the table's 456px minimum. Subject's handle dragged 40px
  // right previews Subject at 160 + 40 = 200px, so the table is 496px wide and the viewport must
  // grow with it, the handle inside it. A canceled drag leaves the 456px table, and a released drag saves the 496px it showed.
  it("grows the viewport with the table while a drag previews px widths", async () => {
    const inner = shrinkToFitBox(renderToString(<BoundsTable />), "inline-block");
    const handle = inner.querySelector<HTMLElement>("[aria-label='Resize Subject column']");
    if (handle === null) {
      throw new Error("expected Subject's handle");
    }
    // The server announces Subject's 240px `size`, and the hydrated handle the 160px it measures.
    expect(handle.getAttribute("aria-valuenow")).toBe("240");
    const root = hydrateRoot(inner, <BoundsTable />);
    cleanups.unshift(() => {
      root.unmount();
    });
    await expect.poll(() => handle.getAttribute("aria-valuenow")).toBe("160");
    const viewport = viewportOf(inner);
    /** Expects the header widths, and a viewport exactly as wide as them that does not scroll. */
    const expectFitted = (widths: readonly number[]): void => {
      expect(headerWidths(inner)).toEqual(widths);
      expect(viewport.clientWidth).toBe(widths.reduce((sum, width) => sum + width, 0));
      expect(overflow(inner)).toBe(0);
    };
    expectFitted([96, 160, 120, 80]);
    let pointerId: number | undefined;
    handle.addEventListener("pointerdown", (event) => {
      pointerId = event.pointerId;
    });

    const drag = async (during?: () => Promise<void>): Promise<void> => {
      const start = handle.getBoundingClientRect();
      const y = start.top + start.height / 2;
      await commands.movePointerTo(start.left + start.width / 2, y);
      await whilePointerPressed(async () => {
        await commands.movePointerTo(start.left + start.width / 2 + 40, y);
        await expect.poll(() => headerWidths(inner)).toEqual([96, 200, 120, 80]);
        expectFitted([96, 200, 120, 80]);
        expect(handle.getBoundingClientRect().right).toBeLessThanOrEqual(
          viewport.getBoundingClientRect().right
        );
        await during?.();
      });
    };

    // WebKit fires no `lostpointercapture` on `releasePointerCapture`, so the case cancels the
    // drag as a browser does when it takes the pointer over for a gesture.
    await drag(async () => {
      if (pointerId === undefined) {
        throw new Error("expected the drag's press");
      }
      handle.dispatchEvent(new PointerEvent("pointercancel", { pointerId, bubbles: true }));
      await expect.poll(() => headerWidths(inner)).toEqual([96, 160, 120, 80]);
    });
    expectFitted([96, 160, 120, 80]);

    await drag();
    await expect.poll(() => handle.getAttribute("aria-valuenow")).toBe("200");
    expectFitted([96, 200, 120, 80]);
  });
});

const PLACED = new Date(Date.UTC(2026, 8, 30, 14, 5));

describe("DataTable date cells in this engine", () => {
  // CLDR 48: en `M/d/yy` and `h:mm a` joined by `{1}, {0}`, nb `d. MMM y` and `HH:mm` joined by
  // `{1}, {0}`, sv `d MMM y` and `HH:mm` joined by a space, fi `d.M.y` and `H.mm` joined by
  // `{1} 'klo' {0}`. Every space is U+00A0.
  it.each([
    ["en-US", "short", "9/30/26,\u00a02:05\u00a0PM"],
    ["nb-NO", "medium", "30.\u00a0sep.\u00a02026,\u00a014:05"],
    ["sv-SE", "medium", "30\u00a0sep.\u00a02026\u00a014:05"],
    ["fi-FI", "medium", "30.9.2026\u00a0klo\u00a014.05"],
  ] as const)("writes %s %s dates with short times as the server does", (locale, dateStyle, expected) => {
    expect(formatDateCell(locale, PLACED, { dateStyle, timeStyle: "short", timeZone: "UTC" })).toBe(expected);
  });

  // CLDR 48: en `MMM d, y` joined to `h:mm a` by the medium `{1}, {0}`, where WebKit's older data
  // writes `at`; sv `d MMMM y` joined to `HH:mm` by the long `{1} 'kl'. {0}`, which WebKit leaves out.
  it.each([
    ["en-US", "medium", "Sep\u00a030,\u00a02026,\u00a02:05\u00a0PM"],
    ["sv-SE", "long", "30\u00a0september\u00a02026\u00a0kl.\u00a014:05"],
  ] as const)("joins %s %s dates to short times with CLDR 48's join", (locale, dateStyle, expected) => {
    expect(formatDateCell(locale, PLACED, { dateStyle, timeStyle: "short", timeZone: "UTC" })).toBe(expected);
  });
});
