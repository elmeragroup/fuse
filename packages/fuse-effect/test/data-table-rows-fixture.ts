// The DataTable harnesses' orders, and the rows harness the selection, visibility, row press, row
// actions and override tests drive. Each rows scenario binds its definition and source once, so the
// reducer and the view always read the same table. Its model records what the table reports.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import * as DataTable from "../src/data-table";
import { mountEffect } from "./mount";

/** An order, the row of most of the harnesses' tables. */
export type Order = {
  readonly id: number;
  readonly customer: string;
  readonly amount: number;
  readonly tags: ReadonlyArray<string>;
};

/**
 * Orders with ids from 1 to `count`, customers named after them, and amounts that grow with them.
 *
 * @param count - How many orders.
 * @returns The orders.
 */
export const ordersOf = (count: number): ReadonlyArray<Order> =>
  Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    customer: `Customer ${String(index + 1)}`,
    amount: (index + 1) * 1000.5,
    tags: [],
  }));

/** Three handwritten orders whose customers and amounts sort differently. */
export const ORDERS: ReadonlyArray<Order> = [
  { id: 1, customer: "Bergen", amount: 1234.5, tags: ["new", "priority"] },
  { id: 2, customer: "Alta", amount: 20, tags: [] },
  { id: 3, customer: "Oslo", amount: 300, tags: ["priority"] },
];

/** Three orders, as React Fuse's `ORDERS_3`, whose second cannot be selected in `eligibility`. */
const ORDERS_3: ReadonlyArray<Order> = ordersOf(3).map((order) => ({
  ...order,
  customer: `Order ${String(order.id)}`,
}));

const RowsScenario = Schema.Literals([
  "toggle",
  "toggleOpen",
  "selection",
  "selectionSingle",
  "eligibility",
  "press",
  "pressInPopover",
  "pressMounted",
  "actions",
  "actionsLate",
  "actionsBody",
  "actionsBare",
  "actionsOwnRow",
  "actionsStandalone",
  "actionsEmpty",
  "actionsRefused",
  "actionsLocale",
  "actionsLocaleDefined",
  "overrides",
  "reservedIds",
  "relabeled",
  "plain",
]);
/** A table the rows harness draws. */
export type RowsScenario = typeof RowsScenario.Type;

const RowsMessage = UiSchema.TaggedEnum({
  Table: { intent: DataTable.Intent },
  Event: { event: DataTable.Event },
  Opened: { rowId: Schema.String },
  Hid: { rowIds: Schema.Array(Schema.String) },
  Bared: { bare: Schema.Boolean },
});
type RowsMessage = typeof RowsMessage.Type;

const RowsModel = Schema.Struct({
  table: DataTable.State,
  /** What the table reported, in order: `pressed <id>`, `chose <action> <id>`, `opened <id>`. */
  log: Schema.Array(Schema.String),
  /** The ids of the rows the source leaves out, which the consumer changes with no table intent. */
  hidden: Schema.Array(Schema.String),
  /** How many times the table asked to close a row's actions menu. */
  menuCloses: Schema.Natural,
  /** Whether the consumer's cell override leaves the actions cell without its menu. */
  bare: Schema.Boolean,
});

/** Customer and Amount columns, both hideable, as React Fuse's registered columns. */
const Toggled = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer", cell: DataTable.text() },
    { id: "amount", name: "Amount", cell: DataTable.number() },
  ],
});

/** The selection column and a Customer column, paged two to a page. */
const Selecting = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    DataTable.selectColumn<Order>({ getRowLabel: (order) => `Select order ${String(order.id)}` }),
    { id: "customer", name: "Customer", cell: DataTable.text() },
  ],
  pagination: {},
});

/** The selection column of a table whose selection holds one row. */
const SelectingOne = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [DataTable.selectColumn<Order>({ getRowLabel: (order) => `Select order ${String(order.id)}` })],
  rowSelection: { multi: false },
});

/** A checkbox column the consumer draws, over rows whose second cannot be selected. */
const Eligible = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    {
      id: "select",
      name: "Select",
      accessor: () => undefined,
      cell: (_h, { row, selectRow }) =>
        selectRow({ label: `Select order ${String(row.id)}`, disabled: false }),
    },
  ],
  rowSelection: { canSelect: (order) => order.id !== 2 },
});

/**
 * A link to the order, a formatted amount, a plain Archive button holding an icon, and an editable
 * note, as React Fuse's row-press columns.
 */
const Pressable = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    {
      id: "customer",
      name: "Customer",
      cell: (h, { row }) => h.a.attr("href", `#order-${String(row.id)}`).children(row.customer),
    },
    { id: "amount", name: "Amount", cell: DataTable.number() },
    {
      id: "archive",
      name: "Archive",
      accessor: () => undefined,
      cell: (h) =>
        h.button
          .attrs({ type: "button", "aria-label": "Archive" })
          .children(
            h.svg
              .attrs({ "aria-hidden": "true", width: "16", height: "16" })
              .children(h.el("rect").attrs({ width: "16", height: "16" }))
          ),
    },
    {
      id: "note",
      name: "Note",
      accessor: () => undefined,
      cell: (h) =>
        h.div
          .attrs({ role: "textbox", "aria-label": "Note", contenteditable: "true" })
          .children("Call first"),
    },
  ],
});

/** A sortable Customer column and the actions column, as React Fuse's row-actions columns. */
const Actioned = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer", header: DataTable.sortHeader, cell: DataTable.text() },
    {
      id: "open",
      name: "Open",
      accessor: () => undefined,
      sortable: false,
      hideable: false,
    },
    DataTable.actionsColumn<Order>({
      getRowName: (order) => order.customer,
      items: [
        { id: "edit", label: "Edit" },
        { kind: "separator" },
        { id: "archive", label: "Archive", variant: "destructive", disabled: (order) => order.id === 3 },
      ],
    }),
  ],
  sorting: {},
});

type Invoice = { readonly id: string; readonly amount: number; readonly placed: Date };

/** The amount twice and the placing date, whose cells the view overrides, as React Fuse's app cells. */
const Overridden = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: [
    { id: "amount", name: "Rounded", cell: DataTable.number() },
    {
      id: "precise",
      name: "Precise",
      accessor: (invoice) => invoice.amount,
      cell: DataTable.number({ maximumFractionDigits: 2 }),
    },
    { id: "placed", name: "Placed", cell: DataTable.date() },
    { id: "open", name: "Open", accessor: () => undefined },
  ],
});

const INVOICE: ReadonlyArray<Invoice> = [{ id: "1", amount: 1234.5, placed: new Date(2026, 0, 15) }];

/** The row actions, whose header the view wraps. */
const ACTIONS = DataTable.actionsColumn<Order>({
  getRowName: (order) => order.customer,
  items: [{ id: "edit", label: "Edit" }],
});

/** The actions column with its header wrapped in the definition. */
const WrappedActions = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ ...ACTIONS, header: (h, context) => h.div.children(ACTIONS.header(h, context)) }],
});

/** The actions column with a header of the definition's own that draws only a hidden icon. */
const IconActions = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ ...ACTIONS, header: (h) => h.span.attr("aria-hidden", "true").children("⋯") }],
});

/** A Customer column and the actions column, drawn in nb-NO with the actions header wrapped. */
const LocalActions = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [{ id: "customer", name: "Customer", cell: DataTable.text() }, ACTIONS],
});

/** Columns whose ids an object inherits, `constructor` and `toString`, which no override names. */
const ReservedIds = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "constructor", name: "Built", accessor: () => "built" },
    { id: "toString", name: "Written", accessor: () => "written" },
  ],
});

/** Customer, Shipping and Amount columns, whose toggle items read Customer, Delivery and Total. */
const Relabeled = DataTable.define<Order>()({
  getRowId: (order) => String(order.id),
  columns: [
    { id: "customer", name: "Customer" },
    { id: "shipping", name: "Shipping", accessor: () => "Post" },
    { id: "amount", name: "Amount" },
  ],
});

/** A consumer's own mount on a row, which marks it. */
const MarkRow = Mount.make("Test.MarkRow", {}, (row: HTMLTableRowElement) =>
  Effect.sync(() => {
    row.setAttribute("data-marked", "");
    return Component.noop;
  })
);

const toTable = (intent: DataTable.Intent): RowsMessage => RowsMessage.Table({ intent });
const onEvent = (event: DataTable.Event): RowsMessage => RowsMessage.Event({ event });

/** The orders the actions scenario's source holds: all but the hidden ones. */
const shownOrders = (hidden: ReadonlyArray<string>) =>
  ORDERS.filter((order) => !hidden.includes(String(order.id)));

type RowsModel = typeof RowsModel.Type;

/** A scenario's table: the intent its reducer applies, and the view it draws. */
type BoundRows = {
  /** The model the harness starts from, given the default one. */
  readonly start: (model: RowsModel) => RowsModel;
  readonly update: (model: RowsModel, intent: DataTable.Intent) => DataTable.State;
  readonly draw: (h: Html.H<RowsMessage>, model: RowsModel) => View.Content<RowsMessage>;
};

/**
 * Binds a definition and the source a model gives it, so `update` and `draw` read one table. `draw`
 * gets the view's base options: the definition, the snapshot and `toMsg`. `start` changes the model
 * the harness starts from, which it keeps when left out.
 */
const bind = <Row, const Id extends string>(
  definition: DataTable.Definition<Row, Id>,
  source: (model: RowsModel) => DataTable.Source<Row>,
  draw: (
    h: Html.H<RowsMessage>,
    table: {
      readonly definition: DataTable.Definition<Row, Id>;
      readonly snapshot: DataTable.Snapshot<Row>;
      readonly toMsg: typeof toTable;
    },
    model: RowsModel
  ) => View.Content<RowsMessage>,
  start: (model: RowsModel) => RowsModel = (model) => model
): BoundRows => ({
  start,
  update: (model, intent) => DataTable.update(definition, source(model), model.table, intent),
  draw: (h, model) =>
    draw(
      h,
      { definition, snapshot: DataTable.derive(definition, source(model), model.table), toMsg: toTable },
      model
    ),
});

/** The consumer's own buttons that drop Alta from the source and bring it back. */
const sourceButtons = (h: Html.H<RowsMessage>) => [
  h.button
    .attrs({ type: "button", "data-testid": "hide-alta" })
    .on("click", RowsMessage.Hid({ rowIds: ["2"] }))
    .children("Hide Alta"),
  h.button
    .attrs({ type: "button", "data-testid": "show-all" })
    .on("click", RowsMessage.Hid({ rowIds: [] }))
    .children("Show all"),
];

/** The consumer's own buttons that drop a menu from the view and bring it back, its rows unchanged. */
const menuButtons = (h: Html.H<RowsMessage>) => [
  h.button
    .attrs({ type: "button", "data-testid": "strip" })
    .on("click", RowsMessage.Bared({ bare: true }))
    .children("Strip"),
  h.button
    .attrs({ type: "button", "data-testid": "restore" })
    .on("click", RowsMessage.Bared({ bare: false }))
    .children("Restore"),
];

/** A scenario whose reducer refuses every close of a row's actions menu, so the State keeps it open. */
const refusingMenuCloses = (rows: BoundRows): BoundRows => ({
  ...rows,
  update: (model, intent) =>
    intent._tag === "OverlayOpenChanged" && intent.overlay.kind === "rowActions" && !intent.open
      ? model.table
      : rows.update(model, intent),
});

/** Alta's actions menu, as the consumer draws it with `parts.rowActions`. */
const altaActions = (parts: DataTable.Parts<Order, RowsMessage>, row: DataTable.RowView<Order>) =>
  parts.rowActions(row, { rowName: row.original.customer, items: [{ id: "edit", label: "Edit" }] });

/** The actions scenarios' source: the orders the consumer has not hidden. */
const actioned = ({ hidden }: RowsModel) => ({ data: shownOrders(hidden) });

/** One pressable row with a link, a number, a button and an editable note. */
const pressable = () => ({ data: ORDERS.slice(0, 1) });

/** Each scenario's table, with the parts the matching React Fuse test renders. */
const ROWS = {
  toggle: bind(
    Toggled,
    () => ({ data: [] }),
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(parts.columnToggle(), parts.content({ label: "Orders" }))
      )
  ),
  toggleOpen: bind(
    Toggled,
    () => ({ data: [] }),
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(parts.columnToggle(), parts.content({ label: "Orders" }))
      ),
    (model) => ({ ...model, table: { ...model.table, columnToggleOpen: "columns" } })
  ),
  selection: bind(
    Selecting,
    () => ({ data: ORDERS_3 }),
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(
          parts.content({ label: "Orders" }),
          parts.pagination(),
          h.p
            .attr("data-testid", "selected")
            .children(`${String(table.snapshot.selectedRowIds.length)} selected.`)
        )
      ),
    (model) => ({ ...model, table: DataTable.makeState({ pageSize: 2 }) })
  ),
  // Two tables in nb-NO: one with the selection column's own header, one whose view draws over it.
  selectionSingle: bind(
    SelectingOne,
    () => ({ data: ORDERS_3 }),
    (h, table) =>
      h.div.children(
        DataTable.view(h, { ...table, key: "built-in", locale: "nb-NO" }, (parts) =>
          parts.content({ label: "Built-in" })
        ),
        DataTable.view(
          h,
          {
            ...table,
            key: "icon",
            locale: "nb-NO",
            headers: { select: (header) => header.span.attr("aria-hidden", "true").children("✓") },
          },
          (parts) => parts.content({ label: "Icon" })
        )
      )
  ),
  eligibility: bind(
    Eligible,
    () => ({ data: ORDERS_3 }),
    (h, table) => DataTable.view(h, table, (parts) => parts.content({ label: "Orders" }))
  ),
  press: bind(Pressable, pressable, (h, table) =>
    DataTable.view(h, { ...table, onEvent }, (parts) =>
      parts.content({ label: "Orders", row: (row) => parts.row(row, { pressable: true }) })
    )
  ),
  pressInPopover: bind(Pressable, pressable, (h, table) =>
    h.div
      .attrs({ popover: "manual", "data-testid": "popover" })
      .children(
        DataTable.view(h, { ...table, onEvent }, (parts) =>
          parts.content({ label: "Orders", row: (row) => parts.row(row, { pressable: true }) })
        )
      )
  ),
  pressMounted: bind(Pressable, pressable, (h, table) =>
    DataTable.view(h, { ...table, onEvent }, (parts) =>
      parts.content({
        label: "Orders",
        row: (row) => parts.row(row, { pressable: true, element: h.tr.onMount(MarkRow()) }),
      })
    )
  ),
  actions: bind(Actioned, actioned, (h, table) =>
    DataTable.view(
      h,
      {
        ...table,
        onEvent,
        cells: {
          open: (cell, context) =>
            cell.span.children(
              cell.a
                .attrs({ href: `#order-${context.rowId}`, "data-testid": `view-${context.rowId}` })
                .children(`View order ${context.rowId}`),
              cell.button
                .attrs({ type: "button", "data-testid": `open-${context.rowId}` })
                .on("click", RowsMessage.Opened({ rowId: context.rowId }))
                .children(`Open order ${context.rowId}`)
            ),
        },
      },
      (parts) =>
        h.div.children(
          parts.columnToggle(),
          parts.content({ label: "Orders", row: (row) => parts.row(row, { pressable: true }) }),
          ...sourceButtons(h)
        )
    )
  ),
  // A saved model names Alta's menu open while the source has not sent Alta yet.
  actionsLate: bind(
    Actioned,
    actioned,
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(parts.content({ label: "Orders" }), ...sourceButtons(h))
      ),
    (model) => ({ ...model, table: { ...model.table, rowActionsOpen: "2" }, hidden: ["2"] })
  ),
  // The consumer draws the rows through `parts.row` in a `<tbody>` of its own.
  actionsBody: bind(Actioned, actioned, (h, table) =>
    DataTable.view(h, table, (parts) =>
      h.div.children(
        parts
          .root({ label: "Orders" })
          .children(parts.header(), h.tbody.children(table.snapshot.rows.map((row) => parts.row(row)))),
        ...sourceButtons(h)
      )
    )
  ),
  // The consumer's cell override draws the actions menu only while its model says so.
  actionsBare: bind(Actioned, actioned, (h, table, { bare }) =>
    DataTable.view(
      h,
      {
        ...table,
        cells: {
          actions: (cell, context) =>
            bare
              ? "None"
              : context.rowActions({ rowName: context.row.customer, items: [{ id: "edit", label: "Edit" }] }),
        },
      },
      (parts) => h.div.children(parts.content({ label: "Orders" }), ...menuButtons(h))
    )
  ),
  // The consumer draws each row as a `<tr>` of its own, with Alta's menu in its second cell while
  // its model says so. The definition has no actions column.
  actionsOwnRow: bind(Toggled, actioned, (h, table, { bare }) =>
    DataTable.view(h, table, (parts) =>
      h.div.children(
        parts.columnToggle(),
        parts.root({ label: "Orders" }).children(
          parts.header(),
          parts.body({
            row: (row) =>
              h.tr
                .key(row.id)
                .children(
                  h.td.children(row.original.customer),
                  h.td.children(bare || row.id !== "2" ? "None" : altaActions(parts, row))
                ),
          })
        ),
        ...menuButtons(h)
      )
    )
  ),
  // The consumer draws Alta's menu outside the table while its model says so. The definition has no
  // actions column.
  actionsStandalone: bind(Toggled, actioned, (h, table, { bare }) =>
    DataTable.view(h, table, (parts) => {
      const alta = table.snapshot.rows.find((row) => row.id === "2");
      return h.div.children(
        parts.columnToggle(),
        parts.content({ label: "Orders" }),
        h.div.children(bare || alta === undefined ? "None" : altaActions(parts, alta)),
        ...menuButtons(h)
      );
    })
  ),
  // The consumer refuses the close, then drops Bergen too, which changes the menus drawn again.
  actionsRefused: refusingMenuCloses(
    bind(Actioned, actioned, (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(
          parts.columnToggle(),
          parts.content({ label: "Orders" }),
          ...sourceButtons(h),
          h.button
            .attrs({ type: "button", "data-testid": "hide-bergen" })
            .on("click", RowsMessage.Hid({ rowIds: ["1", "2"] }))
            .children("Hide Bergen too")
        )
      )
    )
  ),
  // A saved model names Alta's menu open while the source has sent no rows yet.
  actionsEmpty: bind(
    Actioned,
    actioned,
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(parts.content({ label: "Orders" }), ...sourceButtons(h))
      ),
    (model) => ({ ...model, table: { ...model.table, rowActionsOpen: "2" }, hidden: ["1", "2", "3"] })
  ),
  actionsLocale: bind(
    LocalActions,
    () => ({ data: ORDERS }),
    (h, table) =>
      DataTable.view(
        h,
        {
          ...table,
          locale: "nb-NO",
          headers: { actions: (header, context) => header.div.children(ACTIONS.header(header, context)) },
        },
        (parts) => parts.content({ label: "Orders" })
      )
  ),
  // Two tables in nb-NO whose actions headers the definition draws over.
  actionsLocaleDefined: bind(
    WrappedActions,
    () => ({ data: ORDERS }),
    (h, table) =>
      h.div.children(
        DataTable.view(h, { ...table, key: "wrapped", locale: "nb-NO" }, (parts) =>
          parts.content({ label: "Wrapped" })
        ),
        DataTable.view(
          h,
          {
            key: "icon",
            locale: "nb-NO",
            definition: IconActions,
            // A second table the tests only read, which never changes its state.
            snapshot: DataTable.derive(IconActions, { data: ORDERS }, DataTable.makeState()),
            toMsg: toTable,
          },
          (parts) => parts.content({ label: "Icon" })
        )
      )
  ),
  overrides: bind(
    Overridden,
    () => ({ data: INVOICE }),
    (h, table) =>
      DataTable.view(
        h,
        {
          ...table,
          cells: {
            amount: (cell, context) => DataTable.number({ maximumFractionDigits: 0 })(cell, context),
            placed: () => "Date withheld",
            open: (cell, { rowId }) =>
              cell.button.attr("type", "button").on("click", RowsMessage.Opened({ rowId })).children("Open"),
          },
          headers: { open: (header) => header.span.attr("aria-hidden", "true").children("↗") },
        },
        (parts) => parts.content({ label: "Invoices" })
      )
  ),
  reservedIds: bind(
    ReservedIds,
    () => ({ data: ORDERS.slice(0, 1) }),
    (h, table) => DataTable.view(h, table, (parts) => parts.content({ label: "Orders" }))
  ),
  relabeled: bind(
    Relabeled,
    () => ({ data: ORDERS }),
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        h.div.children(
          parts.columnToggle({
            getLabel: (column) =>
              column.id === "shipping"
                ? "Delivery"
                : column.id === "amount"
                  ? h.span.attr("data-testid", "total").children("Total")
                  : column.name,
            getTextLabel: (column) => (column.id === "amount" ? "Total" : undefined),
          }),
          parts.content({ label: "Orders" })
        )
      )
  ),
  plain: bind(
    Toggled,
    () => ({ data: ORDERS }),
    (h, table) =>
      DataTable.view(h, table, (parts) =>
        parts.root({ label: "Orders" }).children(parts.header(), parts.body())
      )
  ),
} satisfies Record<RowsScenario, BoundRows>;

const eventLine = (event: DataTable.Event): string =>
  event._tag === "RowPressed" ? `pressed ${event.rowId}` : `chose ${event.actionId} ${event.rowId}`;

const Rows = Html.component({
  name: "DataTableRowsHarness",
  props: Schema.Struct({ scenario: RowsScenario }),
  model: RowsModel,
  message: RowsMessage,
}).make({
  init: ({ props }) => {
    return ROWS[props.scenario].start({
      table: DataTable.makeState(),
      log: [],
      hidden: [],
      menuCloses: 0,
      bare: false,
    });
  },
  update: {
    Table: ($, { intent }) =>
      $.evolve({
        table: ROWS[$.props.scenario].update($.model, intent),
        menuCloses:
          intent._tag === "OverlayOpenChanged" && intent.overlay.kind === "rowActions" && !intent.open
            ? $.model.menuCloses + 1
            : $.model.menuCloses,
      }),
    Event: ($, { event }) => $.evolve({ log: [...$.model.log, eventLine(event)] }),
    Opened: ($, { rowId }) => $.evolve({ log: [...$.model.log, `opened ${rowId}`] }),
    Hid: ($, { rowIds }) => $.evolve({ hidden: rowIds }),
    Bared: ($, { bare }) => $.evolve({ bare }),
  },
  view: (h, model) =>
    h.div.children(
      ROWS[h.props.scenario].draw(h, model),
      h.output.attr("data-testid", "log").children(model.log.join("; ")),
      h.output.attr("data-testid", "menu-closes").children(String(model.menuCloses))
    ),
});

/**
 * Mounts the rows harness on a scenario.
 *
 * @param scenario - The table to draw.
 * @returns The mounted host.
 */
export const mountRows = (scenario: RowsScenario) =>
  mountEffect((container, key) => BrowserHost.mount(Rows, { scenario }, container, { key }));

/** The table's body rows, in document order. */
export const bodyRows = (): ReadonlyArray<HTMLTableRowElement> => [
  ...document.querySelectorAll<HTMLTableRowElement>("tbody > tr"),
];
