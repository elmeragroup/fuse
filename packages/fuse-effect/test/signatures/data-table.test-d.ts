import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import * as DataTable from "../../src/data-table";
import type { Exactly } from "./same-signature";

type Msg = "opened" | { readonly intent: DataTable.Intent };

declare const h: Html.H<Msg>;

type Order = { readonly id: string; readonly customer: string; readonly amount: number };

// `define` keeps its columns' ids, the selection and actions columns' included, so the view's
// `cells` and `headers` take those ids and no other.
const Orders = DataTable.define<Order>()({
  getRowId: (order) => order.id,
  columns: [
    DataTable.selectColumn<Order>({ getRowLabel: (order) => `Select ${order.id}` }),
    { id: "customer", name: "Customer" },
    { id: "total", name: "Total", accessor: (order) => order.amount },
    DataTable.actionsColumn<Order>({ getRowName: (order) => order.customer, items: [] }),
  ],
});

declare const snapshot: DataTable.Snapshot<Order>;
const toMsg = (intent: DataTable.Intent): Msg => ({ intent });

DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    // A view-bound cell sends the app's own message.
    cells: { customer: (cell) => cell.button.on("click", "opened").children("Open"), select: () => null },
    headers: { total: () => "Total", actions: () => null },
  },
  (parts) => parts.content()
);

DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    // @ts-expect-error -- "amount" is a row key, not one of the definition's column ids.
    cells: { amount: () => null },
  },
  (parts) => parts.content()
);

DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    // @ts-expect-error -- "missing" is not one of the definition's column ids.
    headers: { missing: () => null },
  },
  (parts) => parts.content()
);

// The selection and actions columns take their row type from the definition, so a callback's row
// is typed without an explicit argument.
DataTable.define<Order>()({
  getRowId: (order) => order.id,
  columns: [
    DataTable.selectColumn({ getRowLabel: (order) => `Select ${order.customer}` }),
    DataTable.actionsColumn({
      getRowName: (order) => order.customer,
      items: [{ id: "archive", label: "Archive", disabled: (order) => order.amount > 0 }],
    }),
  ],
});

DataTable.define<Order>()({
  getRowId: (order) => order.id,
  // @ts-expect-error -- a column without an accessor reads a row key, and "total" is none.
  columns: [{ id: "total", name: "Total" }],
});

// A view's override may need a service, which the table's view then needs too, through `content`
// and through the plain parts. A view with no overrides needs none.
declare const clockCell: View.Content<Msg, "Clock">;
declare const localeHeader: View.Content<Msg, "Locale">;
const withServices = DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    cells: { customer: () => clockCell },
    headers: { total: () => localeHeader },
  },
  (parts) => parts.content()
);
const composedWithServices = DataTable.view(
  h,
  { definition: Orders, snapshot, toMsg, cells: { customer: () => clockCell } },
  (parts) => parts.root().children(parts.header(), parts.body())
);
const withoutServices = DataTable.view(h, { definition: Orders, snapshot, toMsg }, (parts) =>
  parts.content()
);
// Each plain part needs only the overrides it draws: `header` the headers', `body` and `row` the
// cells', and `root` neither.
declare const rowView: DataTable.RowView<Order>;
const headerPart = DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    cells: { customer: () => clockCell },
    headers: { total: () => localeHeader },
  },
  (parts) => parts.header()
);
const bodyPart = DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    cells: { customer: () => clockCell },
    headers: { total: () => localeHeader },
  },
  (parts) => parts.body()
);
const rowPart = DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    cells: { customer: () => clockCell },
    headers: { total: () => localeHeader },
  },
  (parts) => parts.row(rowView)
);
const rootPart = DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    cells: { customer: () => clockCell },
    headers: { total: () => localeHeader },
  },
  (parts) => parts.root()
);
export const partsCarryTheirOwnRequirements: [
  Exactly<View.Requirements<typeof headerPart>, "Locale">,
  Exactly<View.Requirements<typeof bodyPart>, "Clock">,
  Exactly<View.Requirements<typeof rowPart>, "Clock">,
  Exactly<View.Requirements<typeof rootPart>, never>,
] = [true, true, true, true];

export const overridesCarryRequirements: [
  Exactly<View.Requirements<typeof withServices>, "Clock" | "Locale">,
  Exactly<View.Requirements<typeof composedWithServices>, "Clock">,
  Exactly<View.Requirements<typeof withoutServices>, never>,
] = [true, true, true];

DataTable.view(
  h,
  {
    definition: Orders,
    snapshot,
    toMsg,
    // @ts-expect-error -- "amount" is not one of the definition's column ids, beside one that is.
    cells: { customer: () => null, amount: () => null },
  },
  (parts) => parts.content()
);
