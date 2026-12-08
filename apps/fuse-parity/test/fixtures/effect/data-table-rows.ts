// The DataTable rows of slice two: the docs' Row selection, Column visibility, Row press, Row
// actions, Cell overrides and Plain parts demos. Parity, looks and the gallery mount these
// fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as DataTable from "@elmeragroup/fuse-effect/data-table";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** One customer, as the Row selection and Row press demos list them. */
export type Customer = { readonly id: number; readonly name: string; readonly city: string };

/** The three customers of the Row selection and Row press demos. */
export const CUSTOMERS: ReadonlyArray<Customer> = [
  { id: 4711, name: "Aurora Bakeri", city: "Tromsø" },
  { id: 4712, name: "Fjellstue AS", city: "Lillehammer" },
  { id: 4713, name: "Havbris", city: "Bergen" },
];

/** One invoice, as the Column visibility and Plain parts demos list them. */
export type Invoice = { readonly id: string; readonly customer: string; readonly amount: number };

/** The three invoices of the Column visibility and Plain parts demos. */
export const INVOICES: ReadonlyArray<Invoice> = [
  { id: "INV-1001", customer: "Aurora Bakeri", amount: 1240 },
  { id: "INV-1002", customer: "Fjellstue AS", amount: 890 },
  { id: "INV-1003", customer: "Havbris", amount: 2110 },
];

/** One product, as the Row actions demo lists them. */
export type Product = { readonly sku: string; readonly name: string; readonly stock: number };

/** The three products of the Row actions demo. */
export const PRODUCTS: ReadonlyArray<Product> = [
  { sku: "FRN-001", name: "Ergonomic Desk Chair", stock: 124 },
  { sku: "AUD-042", name: "Wireless Headphones", stock: 8 },
  { sku: "ACC-033", name: "USB-C Docking Station", stock: 0 },
];

/** One contract, as the Cell overrides demo lists them. */
export type Contract = { readonly name: string; readonly price: number; readonly renews: Date };

const DAY = 24 * 60 * 60 * 1000;

/** The Cell overrides demo's today. */
export const TODAY = Date.UTC(2026, 8, 30);

/** The three contracts of the Cell overrides demo. */
export const CONTRACTS: ReadonlyArray<Contract> = [
  { name: "Spot", price: 94.37, renews: new Date(TODAY + 12 * DAY) },
  { name: "Fixed 12 months", price: 118.9, renews: new Date(TODAY + 190 * DAY) },
  { name: "Fixed 36 months", price: 104.25, renews: new Date(TODAY + 820 * DAY) },
];

/**
 * The Cell overrides demo's renewal text, in whole weeks from `TODAY`.
 *
 * @param renews - The renewal date.
 * @returns The text, such as "in 2 weeks".
 */
export const renewsIn = (renews: Date): string =>
  `in ${String(Math.round(Math.round((renews.getTime() - TODAY) / DAY) / 7))} weeks`;

/** The Row press demo's line before a press. */
export const PRESS_PROMPT = "Click a row to open it.";

const Customers = DataTable.define<Customer>()({
  getRowId: (customer) => String(customer.id),
  columns: [
    DataTable.selectColumn<Customer>({ getRowLabel: (customer) => `Select ${customer.name}` }),
    { id: "name", name: "Customer", cell: DataTable.text() },
    { id: "city", name: "City", cell: DataTable.text() },
  ],
});

const Invoices = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: [
    { id: "id", name: "Invoice", cell: DataTable.text(), hideable: false },
    { id: "customer", name: "Customer", cell: DataTable.text() },
    { id: "amount", name: "Amount", cell: DataTable.currency("NOK") },
  ],
});

const PressableCustomers = DataTable.define<Customer>()({
  getRowId: (customer) => String(customer.id),
  columns: [
    {
      id: "name",
      name: "Customer",
      // The primary action is a real link, so keyboard users reach what a row click does.
      cell: (h, { row }) =>
        h.a
          .attr("href", `#customer-${String(row.id)}`)
          .class("font-medium underline-offset-4 hover:underline")
          .children(row.name),
    },
    { id: "city", name: "City", cell: DataTable.text() },
  ],
});

const Products = DataTable.define<Product>()({
  getRowId: (product) => product.sku,
  columns: [
    { id: "name", name: "Product", cell: DataTable.text() },
    { id: "stock", name: "Stock", cell: DataTable.number() },
    DataTable.actionsColumn<Product>({
      getRowName: (product) => product.name,
      items: [
        { id: "edit", label: "Edit" },
        { id: "restock", label: "Restock", disabled: (product) => product.stock > 0 },
        { kind: "separator" },
        { id: "archive", label: "Archive", variant: "destructive" },
      ],
    }),
  ],
});

const Contracts = DataTable.define<Contract>()({
  getRowId: (contract) => contract.name,
  columns: [
    { id: "name", name: "Contract", cell: DataTable.text() },
    { id: "price", name: "Price per kWh (øre)", cell: DataTable.number() },
    { id: "renews", name: "Renews", cell: DataTable.date() },
  ],
});

/** The demo each row draws. */
export const DataTableRowsDemo = Schema.Literals([
  "row-selection",
  "column-visibility",
  "row-press",
  "row-actions",
  "cell-overrides",
  "plain-parts",
]);

/** The fixture's props. */
export type DataTableRowsFixtureOptions = { readonly demo: typeof DataTableRowsDemo.Type };

const RowsMessage = UiSchema.TaggedEnum({
  Table: { intent: DataTable.Intent },
  Event: { event: DataTable.Event },
});
type RowsMessage = typeof RowsMessage.Type;

const toMsg = (intent: DataTable.Intent): RowsMessage => RowsMessage.Table({ intent });
const onEvent = (event: DataTable.Event): RowsMessage => RowsMessage.Event({ event });

const updateDemo = (
  demo: typeof DataTableRowsDemo.Type,
  table: DataTable.State,
  intent: DataTable.Intent
) => {
  switch (demo) {
    case "row-selection":
      return DataTable.update(Customers, { data: CUSTOMERS }, table, intent);
    case "column-visibility":
    case "plain-parts":
      return DataTable.update(Invoices, { data: INVOICES }, table, intent);
    case "row-press":
      return DataTable.update(PressableCustomers, { data: CUSTOMERS }, table, intent);
    case "row-actions":
      return DataTable.update(Products, { data: PRODUCTS }, table, intent);
    case "cell-overrides":
      return DataTable.update(Contracts, { data: CONTRACTS }, table, intent);
  }
};

/** The line an event writes under the Row press and Row actions demos. */
const eventLine = (event: DataTable.Event): string => {
  if (event._tag === "RowPressed") {
    return `Opened ${CUSTOMERS.find((customer) => String(customer.id) === event.rowId)?.name ?? ""}.`;
  }
  const product = PRODUCTS.find((candidate) => candidate.sku === event.rowId)?.name ?? "";
  const verb = { edit: "Edited", restock: "Restocked", archive: "Archived" }[event.actionId] ?? "";
  return `${verb} ${product}`;
};

const muted = "text-sm text-muted-foreground";

const drawDemo = (
  h: Html.H<RowsMessage>,
  demo: typeof DataTableRowsDemo.Type,
  table: DataTable.State,
  line: string
) => {
  switch (demo) {
    case "row-selection": {
      const snapshot = DataTable.derive(Customers, { data: CUSTOMERS }, table);
      return DataTable.view(h, { definition: Customers, snapshot, toMsg, locale: "en-US" }, (parts) =>
        h.div
          .class("flex flex-col gap-4")
          .children(
            parts.content({ label: "Customers" }),
            h.p.class(muted).children(`${String(snapshot.selectedRowIds.length)} selected.`)
          )
      );
    }
    case "column-visibility": {
      const snapshot = DataTable.derive(Invoices, { data: INVOICES }, table);
      return DataTable.view(h, { definition: Invoices, snapshot, toMsg, locale: "en-US" }, (parts) =>
        h.div
          .class("flex flex-col gap-4")
          .children(
            h.div.class("flex justify-end").children(parts.columnToggle()),
            parts.content({ label: "Invoices" })
          )
      );
    }
    case "row-press": {
      const snapshot = DataTable.derive(PressableCustomers, { data: CUSTOMERS }, table);
      return DataTable.view(
        h,
        { definition: PressableCustomers, snapshot, toMsg, onEvent, locale: "en-US" },
        (parts) =>
          h.div
            .class("flex flex-col gap-4")
            .children(
              parts.content({ label: "Customers", row: (row) => parts.row(row, { pressable: true }) }),
              h.p.class(muted).children(line === "" ? PRESS_PROMPT : line)
            )
      );
    }
    case "row-actions": {
      const snapshot = DataTable.derive(Products, { data: PRODUCTS }, table);
      return DataTable.view(h, { definition: Products, snapshot, toMsg, onEvent, locale: "en-US" }, (parts) =>
        h.div
          .class("flex flex-col gap-4")
          .children(
            parts.content({ label: "Products" }),
            h.p.attr("role", "status").class(muted).children(line)
          )
      );
    }
    case "cell-overrides": {
      const snapshot = DataTable.derive(Contracts, { data: CONTRACTS }, table);
      return DataTable.view(
        h,
        {
          definition: Contracts,
          snapshot,
          toMsg,
          locale: "en-US",
          cells: {
            // A tweak: Fuse's number cell with a default of its own.
            price: (cell, context) => DataTable.number({ maximumFractionDigits: 0 })(cell, context),
            // A replacement: the app's own date cell.
            renews: (cell, { row }) => cell.span.children(renewsIn(row.renews)),
          },
        },
        (parts) => parts.content({ label: "Contracts" })
      );
    }
    case "plain-parts": {
      const snapshot = DataTable.derive(Invoices, { data: INVOICES }, table);
      return DataTable.view(h, { definition: Invoices, snapshot, toMsg, locale: "en-US" }, (parts) =>
        parts.root({ label: "Invoices" }).children(parts.header(), parts.body())
      );
    }
  }
};

const DataTableRowsFixture = Html.component({
  name: "DataTableRowsFixture",
  props: Schema.Struct({ demo: DataTableRowsDemo }),
  model: Schema.Struct({ table: DataTable.State, line: Schema.String }),
  message: RowsMessage,
}).make({
  init: () => ({ table: DataTable.makeState(), line: "" }),
  update: {
    Table: ($, { intent }) => $.evolve({ table: updateDemo($.props.demo, $.model.table, intent) }),
    Event: ($, { event }) => $.evolve({ line: eventLine(event) }),
  },
  view: (h, model) => drawDemo(h, h.props.demo, model.table, model.line),
});

/**
 * Mounts one of slice two's DataTable demos.
 *
 * @param options - The demo.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDataTableRows = (options: DataTableRowsFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(DataTableRowsFixture, options, container, { key }),
    parent
  );
