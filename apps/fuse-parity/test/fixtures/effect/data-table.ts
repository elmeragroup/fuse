// The DataTable rows: the docs' default, Sorting, Pagination, Server-paged, Loading and Empty demos.
// Parity, looks and the gallery mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as DataTable from "@elmeragroup/fuse-effect/data-table";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** One invoice row. */
export type Invoice = {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
  readonly due: Date;
};

/** The three invoices of the default, Sorting, Loading and Empty demos. */
export const INVOICES: ReadonlyArray<Invoice> = [
  { id: "INV-1001", customer: "Aurora Bakeri", amount: 1240, due: new Date(Date.UTC(2026, 9, 1)) },
  { id: "INV-1002", customer: "Fjellstue AS", amount: 890, due: new Date(Date.UTC(2026, 9, 2)) },
  { id: "INV-1003", customer: "Havbris", amount: 2110, due: new Date(Date.UTC(2026, 9, 3)) },
];

const CUSTOMERS = ["Aurora Bakeri", "Fjellstue AS", "Havbris", "Nordlys Kafé", "Solsikke Barnehage"];

/** The Pagination demo's 23 invoices. */
export const PAGED_INVOICES: ReadonlyArray<Invoice> = Array.from({ length: 23 }, (_, index) => ({
  id: `INV-${String(1001 + index)}`,
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "Aurora Bakeri",
  amount: 450 + ((index * 1375) % 9000),
  due: new Date(Date.UTC(2026, 9, 1 + index)),
}));

/** One meter reading. */
export type Reading = { readonly meter: string; readonly kwh: number; readonly readAt: Date };

/** The Server-paged demo's first page of ten readings, with more to come. */
export const READINGS: ReadonlyArray<Reading> = Array.from({ length: 10 }, (_, index) => ({
  meter: `707057500${String(100 + index)}`,
  kwh: 12 + ((index * 7.3) % 40),
  readAt: new Date(Date.UTC(2026, 8, 1, index % 24, (index * 13) % 60)),
}));

/** The page sizes the Pagination demo offers. */
export const PAGE_SIZES = [5, 10, 25] as const;

/** The empty demo's text. */
export const NO_INVOICES_TEXT = "No invoices this month.";

const invoiceColumns = (sortable: boolean): DataTable.Definition<Invoice>["columns"] => [
  { id: "id", name: "Invoice", cell: DataTable.text() },
  {
    id: "customer",
    name: "Customer",
    cell: DataTable.text(),
    header: sortable ? DataTable.sortHeader : undefined,
  },
  {
    id: "amount",
    name: "Amount",
    cell: DataTable.currency("NOK"),
    header: sortable ? DataTable.sortHeader : undefined,
  },
];

const Invoices = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: invoiceColumns(false),
});

const SortedInvoices = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: invoiceColumns(true),
  sorting: { removal: false },
});

const PagedInvoices = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: [
    ...invoiceColumns(false),
    { id: "due", name: "Due", cell: DataTable.date({ timeZone: "Europe/Oslo" }) },
  ],
  pagination: {},
});

const Readings = DataTable.define<Reading>()({
  getRowId: (reading) => reading.meter,
  columns: [
    { id: "meter", name: "Meter", cell: DataTable.text() },
    { id: "kwh", name: "kWh", cell: DataTable.number({ maximumFractionDigits: 1 }) },
    { id: "readAt", name: "Read at", cell: DataTable.dateTime({ timeZone: "Europe/Oslo" }) },
  ],
  pagination: { manual: true },
});

/** The demo each row draws. */
export const DataTableDemo = Schema.Literals([
  "default",
  "sorting",
  "pagination",
  "server",
  "loading",
  "empty",
]);

/** The DataTable fixture's props. */
export type DataTableFixtureOptions = { readonly demo: typeof DataTableDemo.Type };

const TableMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });

/** The demo's table, drawn from its state. */
const drawDemo = <Row>(
  h: Html.H<typeof TableMessage.Type>,
  table: DataTable.State,
  options: {
    readonly definition: DataTable.Definition<Row>;
    readonly source: DataTable.Source<Row>;
    readonly label: string;
    readonly loading?: boolean;
    readonly empty?: string;
    readonly pageSizes?: ReadonlyArray<number>;
  }
) => {
  const snapshot = DataTable.derive(options.definition, options.source, table);
  return DataTable.view(
    h,
    {
      definition: options.definition,
      snapshot,
      toMsg: (intent) => TableMessage.Table({ intent }),
      locale: "en-US",
    },
    (parts) => {
      const content = parts.content({ label: options.label, loading: options.loading, empty: options.empty });
      return snapshot.pageStatus === undefined
        ? h.div.children(content)
        : h.div
            .class("flex flex-col gap-4")
            .children(content, parts.pagination({ pageSizes: options.pageSizes }));
    }
  );
};

/** The demos' state and update: each keeps its table's state, and applies the table's intents. */
const updateDemo = (demo: typeof DataTableDemo.Type, table: DataTable.State, intent: DataTable.Intent) => {
  switch (demo) {
    case "sorting":
      return DataTable.update(SortedInvoices, { data: INVOICES }, table, intent);
    case "pagination":
      return DataTable.update(PagedInvoices, { data: PAGED_INVOICES }, table, intent);
    case "server":
      return DataTable.update(Readings, SERVER_SOURCE, table, intent);
    default:
      return DataTable.update(Invoices, { data: INVOICES }, table, intent);
  }
};

const SERVER_SOURCE: DataTable.Source<Reading> = {
  data: READINGS,
  total: { kind: "unknown", hasMore: true },
};

const DataTableFixture = Html.component({
  name: "DataTableFixture",
  props: Schema.Struct({ demo: DataTableDemo }),
  model: Schema.Struct({ table: DataTable.State }),
  message: TableMessage,
}).make({
  init: ({ props }) => ({ table: DataTable.makeState({ pageSize: props.demo === "pagination" ? 5 : 10 }) }),
  update: {
    Table: ($, { intent }) => $.evolve({ table: updateDemo($.props.demo, $.model.table, intent) }),
  },
  view: (h, model) => {
    switch (h.props.demo) {
      case "default":
        return drawDemo(h, model.table, {
          definition: Invoices,
          source: { data: INVOICES },
          label: "Invoices",
        });
      case "sorting":
        return drawDemo(h, model.table, {
          definition: SortedInvoices,
          source: { data: INVOICES },
          label: "Invoices",
        });
      case "pagination":
        return drawDemo(h, model.table, {
          definition: PagedInvoices,
          source: { data: PAGED_INVOICES },
          label: "Invoices",
          pageSizes: PAGE_SIZES,
        });
      case "server":
        return drawDemo(h, model.table, {
          definition: Readings,
          source: SERVER_SOURCE,
          label: "Meter readings",
        });
      case "loading":
        return drawDemo(h, model.table, {
          definition: Invoices,
          source: { data: [] },
          label: "Invoices",
          loading: true,
        });
      case "empty":
        return drawDemo(h, model.table, {
          definition: Invoices,
          source: { data: [] },
          label: "Invoices",
          empty: NO_INVOICES_TEXT,
        });
    }
  },
});

/**
 * Mounts one DataTable demo.
 *
 * @param options - The demo.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountDataTable = (options: DataTableFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(DataTableFixture, options, container, { key }), parent);
