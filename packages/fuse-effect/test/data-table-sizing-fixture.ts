// The DataTable sizing harness the resize tests drive: React Fuse's ticket and pair tables as
// Effect definitions. Its model keeps the table's State as an app does, and records every
// `columnSizing` a resize commits, as React Fuse's fixtures record each state `onColumnSizingChange`
// produces. A locked table records the commit and keeps its widths, as an app that refuses a resize.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { whilePointerPressed } from "../../fuse/test/pointer-press.ts";
import { roleNamed } from "../../fuse/test/role-named.ts";
import * as DataTable from "../src/data-table";
import { FrameRoot } from "../src/frame";
import { mountEffect } from "./mount";

/** One support ticket, as React Fuse's ticket tables list them. */
export type Ticket = { readonly id: number; readonly subject: string; readonly status: string };

const TICKETS: DataTable.Source<Ticket> = {
  data: [
    { id: 101, subject: "Invoice copy", status: "Open" },
    { id: 102, subject: "Change of address", status: "Waiting" },
  ],
};

/** The width of the ticket table's Ticket column, which cannot be resized. */
export const TICKET_COLUMN_SIZE = 80;

/** The selection column's width in a sized table, React Fuse's `SELECT_COLUMN_SIZE`. */
export const SELECT_COLUMN_SIZE = 48;

/** The width of each of the pair's columns. */
export const PAIR_COLUMN_SIZE = 100;

/** How many times the ticket table has drawn a Subject cell. */
export const subjectCellRenders = { count: 0 };

const subjectText = DataTable.text();

/**
 * React Fuse's resizable ticket table: the selection column, a Ticket column of 80px that cannot
 * resize, a sortable Subject column of 160px between 120 and 200px, and a Status column of 100px
 * with TanStack's default bounds.
 */
const ResizableTickets = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    DataTable.selectColumn<Ticket>({ getRowLabel: (ticket) => `Select ticket ${String(ticket.id)}` }),
    { id: "id", name: "Ticket", size: TICKET_COLUMN_SIZE, resizable: false },
    {
      id: "subject",
      name: "Subject",
      header: DataTable.sortHeader,
      size: 160,
      minSize: 120,
      maxSize: 200,
      cell: (h, context) => {
        subjectCellRenders.count += 1;
        return subjectText(h, context);
      },
    },
    { id: "status", name: "Status", size: 100, sortable: false },
  ],
  sorting: {},
  sizing: {},
});

/**
 * React Fuse's weighted ticket table: Ticket of 80px that cannot resize, Subject `12fr` from 120px
 * and Status `3fr`, 100px by default, up to `statusMax`.
 */
const weightedTicketsOf = (statusMax: number | undefined) =>
  DataTable.define<Ticket>()({
    getRowId: (ticket) => String(ticket.id),
    columns: [
      { id: "id", name: "Ticket", size: 80, resizable: false },
      { id: "subject", name: "Subject", size: 160, minSize: 120, weight: 12 },
      { id: "status", name: "Status", size: 100, maxSize: statusMax, weight: 3 },
    ],
    sizing: {},
  });

/**
 * React Fuse's compact ticket table: a resizable Ticket column of 24px, narrower than the handle's
 * 32px minimum and above TanStack's default `minSize` of 20, and the row-actions column.
 */
const CompactTickets = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "id", name: "Ticket", size: 24 },
    DataTable.actionsColumn<Ticket>({
      getRowName: (ticket) => ticket.subject,
      items: [{ id: "open", label: "Open" }],
    }),
  ],
  sizing: {},
});

/**
 * React Fuse's resizable assignment table: a sortable Queue column of 100px whose label is wider
 * than that, and a Channel column of 150px whose plain label is wider too, with a `maxSize` of
 * `Infinity`, which TanStack reads as no maximum.
 */
const Assignments = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    {
      id: "queue",
      name: "Queue",
      accessor: (ticket) => ticket.subject,
      header: (_h, { sortButton }) => sortButton("Assigned support queue"),
      size: 100,
    },
    {
      id: "channel",
      name: "Channel",
      accessor: (ticket) => ticket.status,
      header: () => "Preferred reply channel",
      size: 150,
      maxSize: Number.POSITIVE_INFINITY,
    },
  ],
  sorting: {},
  sizing: {},
});

/**
 * React Fuse's narrow-neighbor table: a resizable Subject column of 100px and, last, a resizable
 * Ticket column of 20px, narrower than the handle's target.
 */
const NarrowNeighbor = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "subject", name: "Subject", size: 100 },
    { id: "id", name: "Ticket", size: 20, cell: DataTable.number({ useGrouping: false }) },
  ],
  sizing: {},
});

/**
 * React Fuse's overhang table: a Subject column of 100px that cannot resize and, last, a resizable
 * Status column of 100px, whose header the view draws with an absolutely positioned 200px button
 * that starts 40px before the column and ends 60px past the table.
 */
const Overhang = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "subject", name: "Subject", size: 100, resizable: false },
    { id: "status", name: "Status", size: 100 },
  ],
  sizing: {},
});

/** React Fuse's inner table: X of 70px and Y of 90px, laid out from its own `<colgroup>`. */
const Inner = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "x", name: "X", accessor: (ticket) => ticket.subject, size: 70 },
    { id: "y", name: "Y", accessor: (ticket) => ticket.status, size: 90 },
  ],
  sizing: { resizing: false },
});

/** React Fuse's outer table: A and B weighted 1 to 1, whose A cell the view fills with `Inner`. */
const Outer = DataTable.define<Ticket>()({
  getRowId: (ticket) => String(ticket.id),
  columns: [
    { id: "a", name: "A", accessor: (ticket) => ticket.subject, weight: 1 },
    { id: "b", name: "B", accessor: (ticket) => ticket.status, weight: 1 },
  ],
  sizing: {},
});

/** The outer table's one row. */
const FIRST_TICKET: DataTable.Source<Ticket> = { data: TICKETS.data.slice(0, 1) };

/** The pair's columns' bounds, each TanStack's default when `null`. */
const PairBounds = Schema.Struct({
  aMin: Schema.NullOr(Schema.Finite),
  aMax: Schema.NullOr(Schema.Finite),
  bMin: Schema.NullOr(Schema.Finite),
  bMax: Schema.NullOr(Schema.Finite),
});
type PairBounds = typeof PairBounds.Type;

/** React Fuse's pair: A and B of 100px over the ticket rows, weighted 1 to 1 when `weighted`. */
const pairOf = (bounds: PairBounds, weighted: boolean) =>
  DataTable.define<Ticket>()({
    getRowId: (ticket) => String(ticket.id),
    columns: [
      {
        id: "a",
        name: "A",
        accessor: (ticket) => ticket.subject,
        size: PAIR_COLUMN_SIZE,
        minSize: bounds.aMin ?? undefined,
        maxSize: bounds.aMax ?? undefined,
        weight: weighted ? 1 : undefined,
      },
      {
        id: "b",
        name: "B",
        accessor: (ticket) => ticket.status,
        size: PAIR_COLUMN_SIZE,
        minSize: bounds.bMin ?? undefined,
        maxSize: bounds.bMax ?? undefined,
        weight: weighted ? 1 : undefined,
      },
    ],
    sizing: {},
  });

export const SizingScenario = Schema.Literals([
  "tickets",
  "ticketsLocked",
  "ticketsPlain",
  "compact",
  "assignments",
  "weighted",
  "weightedLocked",
  "weightedCapped",
  "pair",
  "weightedPair",
  "sharedPair",
  "narrow",
  "overhang",
  "nested",
  "framed",
  "hidingPair",
  "weightedPairPlain",
  "weightedPlain",
]);
export type SizingScenario = typeof SizingScenario.Type;

const SizingProps = Schema.Struct({
  scenario: SizingScenario,
  /** The width of the box around the table in px, or `null` for the page's. */
  width: Schema.NullOr(Schema.Finite),
  /** The `dir` of the box around the table. */
  dir: Schema.Literals(["ltr", "rtl"]),
  /** The widths the table starts with. */
  initialSizing: DataTable.State.fields.columnSizing,
  bounds: PairBounds,
  /**
   * A `maxSize` the app gives one of the pair's columns in the update that takes a resize's commit,
   * or `null` for none.
   */
  capOnCommit: Schema.NullOr(Schema.Struct({ column: Schema.Literals(["a", "b"]), max: Schema.Finite })),
});
export type SizingOptions = typeof SizingProps.Type;

const SizingModel = Schema.Struct({
  table: DataTable.State,
  /** Each `columnSizing` a resize committed, in order. */
  sizings: Schema.Array(DataTable.State.fields.columnSizing),
  /** Each sort the header sent, by its column. */
  sorts: Schema.Array(Schema.String),
  /** Each key and click the box around the table heard. */
  heard: Schema.Array(Schema.String),
  /** Whether the table's columns may resize. */
  resizing: Schema.Boolean,
  bounds: PairBounds,
});
type SizingModel = typeof SizingModel.Type;

const SizingMessage = UiSchema.TaggedEnum({
  Table: { intent: DataTable.Intent },
  Heard: { what: Schema.String },
  StoppedResizing: {},
  CappedB: { max: Schema.Finite },
  SavedB: { width: Schema.Finite },
});

/** The definition a scenario draws, from the model's resizing and bounds. */
const definitionOf = (scenario: SizingScenario, model: SizingModel): DataTable.Definition<Ticket> => {
  const sizing = { resizing: model.resizing };
  switch (scenario) {
    case "tickets":
    case "ticketsLocked":
    case "ticketsPlain":
      return { ...ResizableTickets, sizing };
    case "weighted":
    case "weightedLocked":
    case "weightedPlain":
      return { ...weightedTicketsOf(undefined), sizing };
    case "weightedCapped":
      return { ...weightedTicketsOf(100), sizing };
    case "compact":
      return CompactTickets;
    case "assignments":
      return Assignments;
    case "pair":
    case "hidingPair":
      return pairOf(model.bounds, false);
    case "weightedPair":
    case "sharedPair":
    case "weightedPairPlain":
      return pairOf(model.bounds, true);
    case "narrow":
      return NarrowNeighbor;
    case "overhang":
      return Overhang;
    case "nested":
      return Outer;
    case "framed":
      return { ...ResizableTickets, sizing };
  }
};

const isLocked = (scenario: SizingScenario): boolean =>
  scenario === "ticketsLocked" || scenario === "weightedLocked";

const labelOf = (scenario: SizingScenario): string => {
  switch (scenario) {
    case "weighted":
    case "weightedLocked":
    case "weightedCapped":
    case "weightedPlain":
      return "Weighted tickets";
    case "pair":
    case "weightedPair":
    case "sharedPair":
    case "hidingPair":
    case "weightedPairPlain":
      return "Pair";
    case "narrow":
      return "Narrow tickets";
    case "overhang":
      return "Overhang tickets";
    case "nested":
      return "Outer";
    case "compact":
      return "Compact tickets";
    case "assignments":
      return "Assignments";
    case "tickets":
    case "ticketsLocked":
    case "ticketsPlain":
    case "framed":
      return "Tickets";
  }
};

/** The pair's bounds after a resize's commit, with the column `capOnCommit` names capped. */
const cappedOnCommit = ({ capOnCommit }: SizingOptions, bounds: PairBounds): PairBounds => {
  if (capOnCommit === null) return bounds;
  return capOnCommit.column === "a"
    ? { ...bounds, aMax: capOnCommit.max }
    : { ...bounds, bMax: capOnCommit.max };
};

const toTable = (intent: DataTable.Intent) => SizingMessage.Table({ intent });

const Sizing = Html.component({
  name: "DataTableSizingHarness",
  props: SizingProps,
  model: SizingModel,
  message: SizingMessage,
}).make({
  init: ({ props }) => ({
    table: { ...DataTable.makeState(), columnSizing: props.initialSizing },
    sizings: [],
    sorts: [],
    heard: [],
    resizing: true,
    bounds: props.bounds,
  }),
  update: {
    Table: ($, { intent }) => {
      const next = DataTable.update(definitionOf($.props.scenario, $.model), TICKETS, $.model.table, intent);
      const sizes = intent._tag === "ColumnSizingCommitted" || intent._tag === "ColumnSizeReset";
      return $.evolve({
        bounds:
          intent._tag === "ColumnSizingCommitted" ? cappedOnCommit($.props, $.model.bounds) : $.model.bounds,
        table: sizes && isLocked($.props.scenario) ? $.model.table : next,
        sizings: sizes ? [...$.model.sizings, next.columnSizing] : $.model.sizings,
        sorts: intent._tag === "SortToggled" ? [...$.model.sorts, intent.columnId] : $.model.sorts,
      });
    },
    Heard: ($, { what }) => $.evolve({ heard: [...$.model.heard, what] }),
    StoppedResizing: ($) => $.evolve({ resizing: false }),
    CappedB: ($, { max }) => $.evolve({ bounds: { ...$.model.bounds, bMax: max } }),
    SavedB: ($, { width }) =>
      $.evolve({ table: { ...$.model.table, columnSizing: { ...$.model.table.columnSizing, b: width } } }),
  },
  view: (h, model) => {
    const { scenario } = h.props;
    const definition = definitionOf(scenario, model);
    const snapshot = DataTable.derive(
      definition,
      scenario === "nested" ? FIRST_TICKET : TICKETS,
      model.table
    );
    const label = labelOf(scenario);
    const plain = (key: string | undefined) =>
      DataTable.view(h, { key, definition, snapshot, toMsg: toTable }, (parts) =>
        parts.root({ label }).children(parts.header(), parts.body())
      );
    const table = (() => {
      switch (scenario) {
        case "ticketsPlain":
        case "weightedPairPlain":
        case "weightedPlain":
          return plain(undefined);
        case "sharedPair":
          return h.div.children(
            DataTable.view(h, { key: "pair", definition, snapshot, toMsg: toTable }, (parts) =>
              parts.content({ label })
            ),
            DataTable.view(h, { key: "copy", definition, snapshot, toMsg: toTable }, (parts) =>
              parts.content({ label: "Pair copy" })
            )
          );
        case "overhang":
          return DataTable.view(
            h,
            {
              definition,
              snapshot,
              toMsg: toTable,
              headers: {
                status: (hh) => [
                  "Status",
                  hh.button
                    .attrs({
                      type: "button",
                      style: "position:absolute;inset-inline-start:-40px;top:0;width:200px",
                    })
                    .children("Filter"),
                ],
              },
            },
            (parts) => parts.content({ label })
          );
        case "nested": {
          const inner = DataTable.derive(Inner, TICKETS, DataTable.makeState());
          return DataTable.view(
            h,
            {
              key: "outer",
              definition,
              snapshot,
              toMsg: toTable,
              cells: {
                a: (hh) =>
                  DataTable.view(
                    hh,
                    { key: "inner", definition: Inner, snapshot: inner, toMsg: toTable },
                    (parts) => parts.root({ label: "Inner" }).children(parts.header(), parts.body())
                  ),
              },
            },
            (parts) => parts.content({ label })
          );
        }
        case "framed": {
          const compact = DataTable.derive(CompactTickets, TICKETS, model.table);
          return FrameRoot(h).children(
            DataTable.view(h, { key: "tickets", definition, snapshot, toMsg: toTable }, (parts) =>
              parts.content({ label })
            ),
            DataTable.view(
              h,
              { key: "compact", definition: CompactTickets, snapshot: compact, toMsg: toTable },
              (parts) => parts.content({ label: "Compact tickets" })
            )
          );
        }
        default:
          return DataTable.view(h, { definition, snapshot, toMsg: toTable }, (parts) =>
            parts.content({ label })
          );
      }
    })();
    return h.div.children(
      h.div
        .attrs({
          "data-testid": "box",
          dir: h.props.dir,
          style: h.props.width === null ? undefined : `width:${String(h.props.width)}px`,
        })
        .on("keydown", ({ key }) => SizingMessage.Heard({ what: key }))
        .on("click", SizingMessage.Heard({ what: "click" }))
        .children(table),
      h.output.attr("data-testid", "sizings").children(JSON.stringify(model.sizings)),
      h.output.attr("data-testid", "sorts").children(model.sorts.join(",")),
      h.output.attr("data-testid", "heard").children(model.heard.join(",")),
      h.button.attr("type", "button").on("click", SizingMessage.StoppedResizing()).children("Stop resizing"),
      h.button
        .attr("type", "button")
        .on("click", SizingMessage.CappedB({ max: 100 }))
        .children("Cap B"),
      h.button
        .attr("type", "button")
        .on("click", SizingMessage.SavedB({ width: 180 }))
        .children("Save B"),
      h.button
        .attr("type", "button")
        .on("click", toTable(DataTable.Intent.VisibilityToggled({ columnId: "a", visible: false })))
        .children("Hide A")
    );
  },
});

/** No saved widths and TanStack's default bounds. */
const DEFAULTS: Omit<SizingOptions, "scenario"> = {
  width: null,
  dir: "ltr",
  initialSizing: {},
  bounds: { aMin: null, aMax: null, bMin: null, bMax: null },
  capOnCommit: null,
};

/**
 * Mounts the sizing harness on a scenario.
 *
 * @param scenario - The table to draw.
 * @param options - The box's width and direction, the starting widths and the pair's bounds.
 * @param parent - Where the harness goes, the page's body when left out.
 * @returns The mounted host.
 */
export const mountSizing = (
  scenario: SizingScenario,
  options: Partial<Omit<SizingOptions, "scenario">> = {},
  parent?: ParentNode
) =>
  mountEffect(
    (container, key) => BrowserHost.mount(Sizing, { ...DEFAULTS, ...options, scenario }, container, { key }),
    parent
  );

/** The column header's width in px. */
export const widthOf = (name: string): number =>
  roleNamed("columnheader", name).getBoundingClientRect().width;

/** A column's resize handle. */
export const handle = (name: string): HTMLElement => roleNamed("separator", `Resize ${name} column`);

/** The width a handle announces, which its column must render at. */
export const announced = (separator: HTMLElement): number => Number(separator.getAttribute("aria-valuenow"));

/** Every `columnSizing` a resize committed, in order. */
export const sizings = (): ReadonlyArray<DataTable.State["columnSizing"]> =>
  Schema.decodeSync(Schema.fromJsonString(Schema.Array(DataTable.State.fields.columnSizing)))(
    page.getByTestId("sizings").element().textContent || "[]"
  );

/** The keys and clicks the box's own Effect handlers heard. */
export const heard = () => page.getByTestId("heard").element().textContent;

/** Records the keys a native listener on the box hears, as an app's listener outside Effect UI. */
export const nativeKeys = (): string[] => {
  const keys: string[] = [];
  const box = page.getByTestId("box").element();
  if (!(box instanceof HTMLElement)) throw new Error("expected the box");
  box.addEventListener("keydown", (event) => {
    keys.push(event.key);
  });
  return keys;
};

/** Mounts a sizing scenario and waits for its last header. */
export const mountTable = async (
  scenario: Parameters<typeof mountSizing>[0],
  options: Parameters<typeof mountSizing>[1] = {},
  last = "Status"
) => {
  const mounted = mountSizing(scenario, options);
  await expect
    .element(page.getByRole("columnheader", { name: last, exact: true }).first())
    .toBeInTheDocument();
  return mounted;
};

/**
 * Presses a handle, moves the pointer to each of `moves`, in px right of the press, runs `during`
 * with the button held, then releases.
 */
export const dragHandle = async (
  name: string | HTMLElement,
  moves: number | readonly number[],
  during?: () => void | Promise<void>
): Promise<void> => {
  const separator = name instanceof HTMLElement ? name : handle(name);
  const start = separator.getBoundingClientRect();
  const container = separator.closest("[data-slot=table-container]");
  if (!(container instanceof HTMLElement)) throw new Error("expected the table container");
  const box = container.getBoundingClientRect();
  await userEvent.hover(separator);
  await whilePointerPressed(async () => {
    for (const dx of [moves].flat()) {
      await userEvent.hover(container, {
        position: {
          x: start.left + start.width / 2 + dx - box.left,
          y: start.top + start.height / 2 - box.top,
        },
      });
    }
    await during?.();
  });
};

/** The id of the next pointer that presses `element`, once it has. */
export const nextPointerId = (element: HTMLElement): (() => number) => {
  let id: number | undefined;
  element.addEventListener(
    "pointerdown",
    (event) => {
      id = event.pointerId;
    },
    { once: true }
  );
  return () => {
    if (id === undefined) throw new Error("expected a press on the element");
    return id;
  };
};

/**
 * Sends a synthetic pointer event to a handle, `dx` px right of the center of `box`, the handle's
 * box now when left out. Unlike a driven pointer, several of them run in one task, before the
 * render the first one causes.
 */
export const pointerAt = (
  separator: HTMLElement,
  type: string,
  pointerId: number,
  dx: number,
  box: DOMRect = separator.getBoundingClientRect()
): void => {
  separator.dispatchEvent(
    new PointerEvent(type, {
      pointerId,
      isPrimary: true,
      button: 0,
      clientX: box.left + box.width / 2 + dx,
      clientY: box.top + box.height / 2,
      bubbles: true,
      cancelable: true,
    })
  );
};

/** Sends a synthetic key press to a handle, in the task that calls it. */
export const keyAt = (separator: HTMLElement, key: string): void => {
  separator.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
};

/** Clicks one of the harness's buttons without moving the pointer, as the app's own change. */
export const clickHarness = (name: string) => {
  roleNamed("button", name).dispatchEvent(new MouseEvent("click", { bubbles: true }));
};
