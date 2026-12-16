import * as Schema from "effect/Schema";

import type * as DataTable from "../../src/data-table";
import { makePage, makeQuery } from "../../src/data-table-contract";
import * as DataTableFilter from "../../src/data-table-filter";
import type { Exactly } from "./same-signature";

const Order = Schema.Struct({ amount: Schema.FiniteFromString });
const fields = DataTableFilter.fields<typeof Order.Type>()({
  amount: { kind: "number", label: "Amount" },
  large: { kind: "boolean", label: "Large", toggle: true },
});
const Query = makeQuery({ sortIds: ["amount"], fields, maxPageSize: 50 });
const Page = makePage({ row: Order, fields });

// Unit under test: the contract's public types. Oracle: the requested table and
// applied filter slices, the host's row codec and the field kinds in the view.
declare const table: DataTable.State;
declare const filter: DataTableFilter.State;
Schema.encodeSync(Query)({ pagination: table.pagination, sorting: table.sorting, filters: filter.filters });
declare const page: typeof Page.Type;
const _source: DataTable.Source<typeof Order.Type> = page;
const _serverFacets: DataTableFilter.ViewOptions<typeof Order.Type, never>["serverFacets"] = page.facets;

/** The page keeps both sides of the row codec and each field's facet. */
export const checks: [
  Exactly<(typeof Page.Type.data)[number], typeof Order.Type>,
  Exactly<(typeof Page.Encoded.data)[number], typeof Order.Encoded>,
  Exactly<typeof Query.Type.filters, DataTableFilter.State["filters"]>,
  Exactly<
    NonNullable<typeof Page.Type.facets>["amount"],
    { readonly range: readonly [number, number] } | undefined
  >,
] = [true, true, true, true];

makeQuery({
  sortIds: [],
  maxPageSize: 20,
  // @ts-expect-error -- a text field cannot use number operators.
  fields: { name: { kind: "text", operators: ["isBetween"] } },
});
