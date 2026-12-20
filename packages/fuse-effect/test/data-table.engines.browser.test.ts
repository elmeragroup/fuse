// The DataTable's engine-sensitive output in Chromium and WebKit: its date cells' text, and a
// weighted table's first paint and hydration.
//
// The date cells. Unit under test: the `date` and `dateTime`
// cell renderers drawn through `DataTable.view`. Oracle: React Fuse's
// `data-table.engines.browser.test.tsx`, whose CLDR 48 table gives the medium date and the short
// time each locale writes, and React Fuse's `DataTable.Date` and `DataTable.DateTime`, whose style
// defaults hold for a style passed as `undefined`. Every space is U+00A0.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as HtmlHydrate from "effect/ui/html/HtmlHydrate";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as UiSchema from "effect/ui/UiSchema";
import { afterEach, describe, expect, it } from "vitest";
import { commands, page } from "vitest/browser";

import { saveFailure } from "../../fuse/test/failure-capture.ts";
import { whilePointerPressed } from "../../fuse/test/pointer-press.ts";
import "../dist/styles.css";
import * as DataTable from "../src/data-table";
import { SupportedLocaleSchema } from "../src/locale-provider";
import { serveAndHydrate } from "./hydrate";
import { mountEffect } from "./mount";

type Placed = { readonly id: string; readonly at: Date };

const PLACED: ReadonlyArray<Placed> = [{ id: "1", at: new Date(Date.UTC(2026, 8, 30, 14, 5)) }];

const Dates = DataTable.define<Placed>()({
  getRowId: (row) => row.id,
  columns: [
    { id: "at", name: "Date", cell: DataTable.date({ dateStyle: undefined, timeZone: "UTC" }) },
    {
      id: "time",
      name: "Date and time",
      accessor: (row) => row.at,
      cell: DataTable.dateTime({ dateStyle: undefined, timeStyle: undefined, timeZone: "UTC" }),
    },
  ],
});

const DateCells = Html.component({
  name: "DataTableDateCells",
  props: Schema.Struct({ locale: SupportedLocaleSchema }),
  model: Schema.Struct({ table: DataTable.State }),
  message: Schema.Never,
}).make({
  init: () => ({ table: DataTable.makeState() }),
  update: ($) => $.model,
  view: (h, model) =>
    DataTable.view(
      h,
      {
        definition: Dates,
        snapshot: DataTable.derive(Dates, { data: PLACED }, model.table),
        toMsg: () => {
          throw new Error("the date cells send nothing");
        },
        locale: h.props.locale,
      },
      (parts) => parts.content({ label: "Placed" })
    ),
});

describe("DataTable date cells in this engine", () => {
  it.each([
    ["en-US", "Sep\u00a030,\u00a02026", "Sep\u00a030,\u00a02026,\u00a02:05\u00a0PM"],
    ["nb-NO", "30.\u00a0sep.\u00a02026", "30.\u00a0sep.\u00a02026,\u00a014:05"],
  ] as const)(
    "writes %s's medium date and short time for styles passed as undefined",
    async (locale, date, dateTime) => {
      mountEffect((container, key) => BrowserHost.mount(DateCells, { locale }, container, { key }));
      await expect.element(page.getByRole("cell").first()).toBeInTheDocument();
      expect(
        page
          .getByRole("cell")
          .elements()
          .map((cell) => cell.textContent)
      ).toEqual([date, dateTime]);
    }
  );
});

// A weighted DataTable's first paint and hydration. Unit under test: `DataTable.view` with weighted
// columns, from the server's HTML to the hydrated layout. Oracles: React Fuse's
// `data-table.engines.browser.test.tsx`, its CSS `fr` arithmetic with per-column bounds by hand, as
// each case's comment works out, and hydration that adopts every server node and moves no width.

type Ticket = {
  readonly id: number;
  readonly subject: string;
  readonly status: string;
  readonly channel: string;
};

const TICKETS: DataTable.Source<Ticket> = {
  data: [{ id: 101, subject: "Invoice copy", status: "Open", channel: "Email" }],
};

/** React Fuse's weighted ticket table: Ticket 80px, Subject `12fr` from 120px, Status `3fr`. */
const WeightedTickets = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "id", name: "Ticket", size: 80, resizable: false },
    { id: "subject", name: "Subject", size: 160, minSize: 120, weight: 12 },
    { id: "status", name: "Status", size: 100, weight: 3 },
  ],
  sizing: {},
});

/**
 * The issue #1315 table. Ticket is 96px and Status 120px, so 216px are fixed. Subject is `12fr`
 * with a `minSize` of 160 and Channel `3fr` with a `minSize` of 80, so every column fits at 456px.
 * Only Subject resizes, as only its header draws a handle in React Fuse's fixture. Its `size` of
 * 240px is the width it announces before it measures, which no case's layout gives it.
 */
const boundsOf = (subjectMax: number | undefined, channelMax: number | undefined) =>
  DataTable.define<Ticket>()({
    getRowId: (ticket) => String(ticket.id),
    columns: [
      { id: "id", name: "Ticket", size: 96, resizable: false },
      { id: "subject", name: "Subject", size: 240, minSize: 160, maxSize: subjectMax, weight: 12 },
      { id: "status", name: "Status", size: 120, resizable: false },
      { id: "channel", name: "Channel", minSize: 80, maxSize: channelMax, weight: 3, resizable: false },
    ],
    sizing: {},
  });

const WeightedProps = Schema.Struct({
  table: Schema.Literals(["tickets", "bounds"]),
  subjectMax: Schema.NullOr(Schema.Finite),
  channelMax: Schema.NullOr(Schema.Finite),
  /**
   * The consumer's `forward` on the table's element: none, one that wraps the table in a `<div>`, one
   * that sets the table's own `style`, or one that passes the table to a component's slot.
   */
  forward: Schema.Literals(["none", "wrap", "style", "slot"]),
  /**
   * The `<caption>` the view composes `root` with ahead of `header` and `body`: none, an `h.caption`
   * of its own, or one a child component draws.
   */
  caption: Schema.Literals(["none", "element", "component"]),
});
type WeightedProps = typeof WeightedProps.Type;

const WeightedMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });

/** A component that draws what its parent passes for `body` inside a `<div>` of its own. */
const Framed = Html.component({
  name: "DataTableSlotFrame",
  model: Schema.Struct({}),
  message: Schema.Never,
  slots: ["body"],
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.div.attr("data-testid", "frame").children(h.slots.body),
});

/** A component that draws a `<caption>` of its own. */
const Caption = Html.component({
  name: "DataTableCaption",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.caption.children("Open tickets"),
});

const definitionOf = (props: WeightedProps): DataTable.Definition<Ticket> =>
  props.table === "tickets"
    ? WeightedTickets
    : boundsOf(props.subjectMax ?? undefined, props.channelMax ?? undefined);

const Weighted = Html.component({
  name: "DataTableWeightedFirstPaint",
  props: WeightedProps,
  model: Schema.Struct({ table: DataTable.State }),
  message: WeightedMessage,
}).make({
  init: () => ({ table: DataTable.makeState() }),
  update: {
    Table: ($, { intent }) =>
      $.evolve({ table: DataTable.update(definitionOf($.props), TICKETS, $.model.table, intent) }),
  },
  view: (h, model) => {
    const definition = definitionOf(h.props);
    return DataTable.view(
      h,
      {
        definition,
        snapshot: DataTable.derive(definition, TICKETS, model.table),
        toMsg: (intent) => WeightedMessage.Table({ intent }),
        locale: "en-US",
      },
      (parts) => {
        const element = (() => {
          switch (h.props.forward) {
            case "none":
              return undefined;
            case "wrap":
              return h.table.forward((node) => h.div.attr("data-testid", "wrap").children(node));
            case "style":
              return h.table.forward((node) => node.attr("style", "color:red"));
            case "slot":
              return h.table.forward((node) => h.div.children(Framed(h, { slots: { body: node } })));
          }
        })();
        switch (h.props.caption) {
          case "none":
            return parts.content({ label: "Tickets", element });
          case "element":
            return parts
              .root({ label: "Tickets", element })
              .children(h.caption.children("Open tickets"), parts.header(), parts.body());
          case "component":
            return parts
              .root({ label: "Tickets", element })
              .children(Caption(h, {}), parts.header(), parts.body());
        }
      }
    );
  },
});

const TICKETS_PROPS: WeightedProps = {
  table: "tickets",
  subjectMax: null,
  channelMax: null,
  forward: "none",
  caption: "none",
};
const BOUNDS_PROPS: WeightedProps = {
  table: "bounds",
  subjectMax: null,
  channelMax: null,
  forward: "none",
  caption: "none",
};
/** The issue #1315 table with Subject capped at 400px and Channel at 100px. */
const CAPPED_PROPS: WeightedProps = { ...BOUNDS_PROPS, subjectMax: 400, channelMax: 100 };

const cleanups: Array<() => void> = [];

afterEach(async ({ task }) => {
  await saveFailure(task);
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** The server's HTML for the weighted table. */
const serverHtml = (props: WeightedProps): Promise<string> =>
  Effect.runPromise(HtmlServer.renderToHtml(Weighted, props)).then(({ html }) => html);

/** The header cell widths, left to right, to a tenth of a px. */
const headerWidths = (host: Element): number[] =>
  [...host.querySelectorAll("thead th")].map(
    (cell) => Math.round(cell.getBoundingClientRect().width * 10) / 10
  );

/** A box `width` px wide holding `markup`, before any script runs. */
const serverBox = (markup: string, width: number): HTMLElement => {
  const host = document.createElement("div");
  host.style.width = `${String(width)}px`;
  host.innerHTML = markup;
  document.body.append(host);
  cleanups.push(() => {
    host.remove();
  });
  return host;
};

/** The table's viewport in `host`. */
const viewportOf = (host: Element): HTMLElement => {
  const viewport = host.querySelector<HTMLElement>("[data-slot=table-viewport]");
  if (viewport === null) throw new Error("expected the table's viewport");
  return viewport;
};

/** How far the table scrolls sideways in its viewport, in px. */
const overflow = (host: Element): number => {
  const viewport = viewportOf(host);
  return viewport.scrollWidth - viewport.clientWidth;
};

describe("DataTable weighted hydration", () => {
  // Beside the 80px Ticket column the rest of an 800px or a 1200px box splits 12:3, and the table's
  // minimum is 232px, Ticket's 80px beside Subject's 120px `minSize` and Status's 32px handle floor.
  it("paints the server's weighted widths at any box width and keeps them through hydration", async () => {
    const markup = await serverHtml(TICKETS_PROPS);
    expect(headerWidths(serverBox(markup, 1200))).toEqual([80, 896, 224]);
    const box = serverBox(markup, 800);
    expect(headerWidths(box)).toEqual([80, 576, 144]);
    const table = box.querySelector("table");
    if (table === null) throw new Error("expected the server-rendered table");
    expect(getComputedStyle(table).minWidth).toBe("232px");

    let served: number[] = [];
    const { host, rebuilt } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Weighted, TICKETS_PROPS, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Weighted, TICKETS_PROPS, container, state),
      (container) => {
        container.style.width = "800px";
        served = headerWidths(container);
      }
    );
    expect(served).toEqual([80, 576, 144]);
    expect(rebuilt()).toEqual([]);
    // The Subject handle announces its measured width once the hydrated mount has measured it.
    const subject = host.querySelector("[aria-label='Resize Subject column']");
    await expect.poll(() => subject?.getAttribute("aria-valuenow")).toBe("576");
    expect(headerWidths(host)).toEqual([80, 576, 144]);
  });
});

describe("DataTable weighted column bounds", () => {
  // In a 600px box the 384px of share space split 12:3 would give Channel 76.8px, so Channel holds
  // 80px and Subject takes the other 304px.
  it("fits a 600px box with each column at or above its minSize, and keeps the widths through hydration", async () => {
    const { host, rebuilt } = await serveAndHydrate(
      (key) => HtmlServer.renderToHtml(Weighted, BOUNDS_PROPS, { key }),
      (container, state) => HtmlHydrate.hydrateEffect(Weighted, BOUNDS_PROPS, container, state),
      (container) => {
        container.style.width = "600px";
        expect(headerWidths(container)).toEqual([96, 304, 120, 80]);
        expect(overflow(container)).toBe(0);
      }
    );
    expect(rebuilt()).toEqual([]);
    const subject = host.querySelector("[aria-label='Resize Subject column']");
    await expect.poll(() => subject?.getAttribute("aria-valuenow")).toBe("304");
    expect(headerWidths(host)).toEqual([96, 304, 120, 80]);
    expect(overflow(host)).toBe(0);
  });

  // In 1000px the 784px of share space split 12:3, 627.2 and 156.8. At 456px every column sits at
  // its minimum, and a 400px box scrolls.
  it("splits by weight inside the bounds, sits at the minimums at 456px and scrolls below them", async () => {
    const markup = await serverHtml(BOUNDS_PROPS);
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
  it("stops at the sum of the maximums when every weighted column is capped", async () => {
    const host = serverBox(await serverHtml(CAPPED_PROPS), 1000);
    const widths = headerWidths(host);
    expect(widths).toEqual([96, 400, 120, 100]);
    const table = host.querySelector("table")?.getBoundingClientRect().width;
    expect(table).toBe(widths.reduce((sum, width) => sum + width, 0));
    expect(table).toBeLessThan(host.getBoundingClientRect().width);
  });
});

// A consumer's `forward` on the table's element runs inside the sizing, so the `<colgroup>` and the
// layout's bounds must land on the table it resolves to. A wrapping forward leaves the table inside a
// `<div>`, a style forward writes the table's own `style`, and a slot forward passes the table to
// another component, which draws it. Oracles: the 800px split worked out in "paints the server's
// weighted widths", and the capped table's 716px worked out in "stops at the sum of the maximums";
// the consumer's own `color` stays.
describe("DataTable weighted table under a consumer's forward", () => {
  it.each([
    ["wraps", { ...TICKETS_PROPS, forward: "wrap" }, 800, [80, 576, 144], ""],
    ["styles", { ...CAPPED_PROPS, forward: "style" }, 1000, [96, 400, 120, 100], "red"],
    ["slots", { ...TICKETS_PROPS, forward: "slot" }, 800, [80, 576, 144], ""],
  ] as const)(
    "lays out a table whose forward %s it, at first paint and through hydration",
    async (_forward, props, width, expected, color) => {
      expect(headerWidths(serverBox(await serverHtml(props), width))).toEqual(expected);

      let served: number[] = [];
      const { host, rebuilt } = await serveAndHydrate(
        (key) => HtmlServer.renderToHtml(Weighted, props, { key }),
        (container, state) => HtmlHydrate.hydrateEffect(Weighted, props, container, state),
        (container) => {
          container.style.width = `${String(width)}px`;
          served = headerWidths(container);
        }
      );
      expect(served).toEqual(expected);
      expect(rebuilt()).toEqual([]);
      const subject = host.querySelector("[aria-label='Resize Subject column']");
      await expect.poll(() => subject?.getAttribute("aria-valuenow")).toBe(String(expected[1]));
      expect(headerWidths(host)).toEqual(expected);
      expect(host.querySelector("table")?.style.color).toBe(color);
    }
  );
});

// HTML's table content model puts a `<caption>` first, then the `<colgroup>`, then the sections. A
// view that composes `root` with its own caption, an element or one a child component draws, keeps
// that order at first paint and through hydration, and the widths are the 800px split worked out in
// "paints the server's weighted widths".
describe("DataTable weighted table with a caption of the view's own", () => {
  it.each(["element", "component"] as const)(
    "draws the <colgroup> after the caption (%s), at first paint and through hydration",
    async (caption) => {
      const props: WeightedProps = { ...TICKETS_PROPS, caption };
      const order = (host: Element): string[] =>
        [...(host.querySelector("table")?.children ?? [])].map((child) => child.tagName);
      const ORDER = ["CAPTION", "COLGROUP", "THEAD", "TBODY"];
      const box = serverBox(await serverHtml(props), 800);
      expect(order(box)).toEqual(ORDER);
      expect(headerWidths(box)).toEqual([80, 576, 144]);

      const { host, rebuilt } = await serveAndHydrate(
        (key) => HtmlServer.renderToHtml(Weighted, props, { key }),
        (container, state) => HtmlHydrate.hydrateEffect(Weighted, props, container, state),
        (container) => {
          container.style.width = "800px";
        }
      );
      expect(rebuilt()).toEqual([]);
      expect(order(host)).toEqual(ORDER);
      expect(headerWidths(host)).toEqual([80, 576, 144]);
    }
  );
});

/** A wide box whose child sizes to its content, holding `markup` before any script runs. */
const shrinkToFitBox = (markup: string, host: "inline-block" | "grid auto track"): HTMLElement => {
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
};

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
    async ({ host, root, minimums }) => {
      document.documentElement.style.fontSize = `${String(root)}px`;
      cleanups.push(() => {
        document.documentElement.style.removeProperty("font-size");
      });
      const inner = shrinkToFitBox(await serverHtml(BOUNDS_PROPS), host);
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
  // grow with it, the handle inside it. A canceled drag leaves the 456px table, and a released drag
  // saves the 496px it showed. A consumer's `forward` that wraps the table keeps all of it.
  it.each([
    ["", BOUNDS_PROPS],
    [" under a wrapping forward", { ...BOUNDS_PROPS, forward: "wrap" }],
  ] as const)(
    "grows the viewport with the table while a drag previews px widths%s",
    async (_forward, props) => {
      const { host } = await serveAndHydrate(
        (key) => HtmlServer.renderToHtml(Weighted, props, { key }),
        (container, state) => HtmlHydrate.hydrateEffect(Weighted, props, container, state),
        (container) => {
          container.style.display = "inline-block";
          // The server announces Subject's 240px `size`.
          expect(
            container.querySelector("[aria-label='Resize Subject column']")?.getAttribute("aria-valuenow")
          ).toBe("240");
        }
      );
      const handle = host.querySelector<HTMLElement>("[aria-label='Resize Subject column']");
      if (handle === null) throw new Error("expected Subject's handle");
      await expect.poll(() => handle.getAttribute("aria-valuenow")).toBe("160");
      const viewport = viewportOf(host);
      /** Expects the header widths, and a viewport exactly as wide as them that does not scroll. */
      const expectFitted = (widths: readonly number[]): void => {
        expect(headerWidths(host)).toEqual(widths);
        expect(viewport.clientWidth).toBe(widths.reduce((sum, width) => sum + width, 0));
        expect(overflow(host)).toBe(0);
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
          await expect.poll(() => headerWidths(host)).toEqual([96, 200, 120, 80]);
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
        if (pointerId === undefined) throw new Error("expected the drag's press");
        handle.dispatchEvent(new PointerEvent("pointercancel", { pointerId, bubbles: true }));
        await expect.poll(() => headerWidths(host)).toEqual([96, 160, 120, 80]);
      });
      expectFitted([96, 160, 120, 80]);

      await drag();
      await expect.poll(() => handle.getAttribute("aria-valuenow")).toBe("200");
      expectFitted([96, 200, 120, 80]);
    }
  );
});
