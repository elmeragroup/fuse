import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as DataTable from "@elmeragroup/fuse-effect/data-table";

import type { PageFamily } from "../family";

type Invoice = { readonly id: string; readonly customer: string };

/** Twelve invoices whose customers sort against their ids: the first sorted is the last listed. */
const INVOICES: ReadonlyArray<Invoice> = Array.from({ length: 12 }, (_, index) => ({
  id: `F-${String(101 + index)}`,
  customer: `Kunde ${String.fromCodePoint(76 - index)}`,
}));

const Invoices = DataTable.define<Invoice>()({
  getRowId: (invoice) => invoice.id,
  columns: [
    { id: "id", name: "Faktura" },
    { id: "customer", name: "Kunde", header: DataTable.sortHeader },
  ],
  sorting: {},
  pagination: {},
});

const SOURCE: DataTable.Source<Invoice> = { data: INVOICES };

const TableMessage = UiSchema.TaggedEnum({ Table: { intent: DataTable.Intent } });

/** A sorted, paged table of twelve invoices, five to a page, whose state lives in the model. */
const Invoicing = Html.component({
  name: "PackedDataTable",
  model: Schema.Struct({ table: DataTable.State }),
  message: TableMessage,
}).make({
  init: () => ({ table: DataTable.makeState({ pageSize: 5 }) }),
  update: {
    Table: ($, { intent }) => $.evolve({ table: DataTable.update(Invoices, SOURCE, $.model.table, intent) }),
  },
  view: (h, model) =>
    DataTable.view(
      h,
      {
        definition: Invoices,
        snapshot: DataTable.derive(Invoices, SOURCE, model.table),
        toMsg: (intent) => TableMessage.Table({ intent }),
      },
      (parts) =>
        h.div.children(parts.content({ label: "Fakturaer" }), parts.pagination({ pageSizes: [5, 10] }))
    ),
});

/** The DataTable, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Invoicing(h, {}) };
