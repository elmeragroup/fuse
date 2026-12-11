// The filter's subpath exports core's filter model types under React Fuse's names, and its State,
// intents, slots and fields carry those names, so a host can name a filter value, an operator or an
// applied filter from `@elmeragroup/fuse-effect/data-table-filter` alone. Oracle: core's filter
// model, which React Fuse's entry re-exports under the same names.
import type * as DatePresets from "@elmeragroup/fuse-core/components/data-table-filter/date-presets";
import type * as FilterModel from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";

import * as DataTableFilter from "../../src/data-table-filter";
import type { Exactly } from "./same-signature";

type Order = { readonly id: string; readonly status: "paid" | "overdue"; readonly amount: number };

const orderFields = DataTableFilter.fields<Order>()({
  status: {
    kind: "option",
    label: "Status",
    options: [
      { value: "paid", label: "Paid" },
      { value: "overdue", label: "Overdue" },
    ],
  },
  amount: { kind: "number", label: "Amount" },
});

type FilterShown = Extract<DataTableFilter.Intent, { readonly _tag: "FilterShown" }>;
type OperatorChanged = Extract<DataTableFilter.Intent, { readonly _tag: "OperatorChanged" }>;
type FormatOperator = NonNullable<DataTableFilter.ViewOptions<Order, never>["formatOperator"]>;
type DateEditor = DataTableFilter.DateEditorState<Order, never>;
type Parse = typeof DataTableFilter.parseColumnFilters<Order>;

// `OPERATORS` is a value, read where a value goes.
const operators = DataTableFilter.OPERATORS;

export const modelTypesAreCore: [
  Exactly<DataTableFilter.FilterValue, FilterModel.FilterValue>,
  Exactly<DataTableFilter.IsoDate, FilterModel.IsoDate>,
  Exactly<DataTableFilter.FilterKind, FilterModel.FilterKind>,
  Exactly<DataTableFilter.FilterOperator, FilterModel.FilterOperator>,
  Exactly<DataTableFilter.FilterOperator<"number">, FilterModel.FilterOperator<"number">>,
  Exactly<DataTableFilter.OperatorTarget, FilterModel.OperatorTarget>,
  Exactly<DataTableFilter.DatePresetKey, DatePresets.DatePresetKey>,
  Exactly<DataTableFilter.FilterEntry, FilterModel.DataTableFilterEntry>,
  Exactly<typeof operators, typeof FilterModel.OPERATORS>,
] = [true, true, true, true, true, true, true, true, true];

// An applied filter is read-only, as core's entry is.
declare const entry: DataTableFilter.FilterEntry;
declare const otherValue: DataTableFilter.FilterValue;
// @ts-expect-error -- an applied filter's `id` is read-only.
entry.id = "amount";
// @ts-expect-error -- an applied filter's `value` is read-only.
entry.value = otherValue;

// Each public type that carries a filter value, an operator or a kind carries the exported name.
export const publicTypesCarryTheExportedNames: [
  Exactly<DataTableFilter.State["filters"], FilterModel.DataTableFilterState>,
  Exactly<DataTableFilter.State["filters"][number], DataTableFilter.FilterEntry>,
  Exactly<DataTableFilter.State["filters"][number]["value"], DataTableFilter.FilterValue>,
  Exactly<DataTableFilter.Ghost["value"], DataTableFilter.FilterValue>,
  Exactly<FilterShown["value"], DataTableFilter.FilterValue | null>,
  Exactly<OperatorChanged["operator"], DataTableFilter.FilterOperator>,
  Exactly<DataTableFilter.Draft["operator"], DataTableFilter.FilterOperator>,
  Exactly<Parameters<FormatOperator>, [DataTableFilter.FilterOperator, DataTableFilter.FilterKind, string]>,
  Exactly<DataTableFilter.ChipFilter<Order>["value"], DataTableFilter.FilterValue>,
  Exactly<DateEditor["operator"], DataTableFilter.FilterOperator<"date">>,
  Exactly<DateEditor["values"], ReadonlyArray<DataTableFilter.IsoDate>>,
  Exactly<NonNullable<DataTableFilter.DateField<Order>["presets"]>[number], DataTableFilter.DatePresetKey>,
  Exactly<Parameters<Parse>, [unknown, DataTableFilter.Fields<Order>]>,
  Exactly<ReturnType<Parse>, DataTableFilter.State["filters"]>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true];

// The state's filter value is core's union, not a wider type: a number range holds two values.
type StateValue = DataTableFilter.State["filters"][number]["value"];
// @ts-expect-error -- `isBetween` holds exactly two values.
export const halfRange: StateValue = { kind: "number", operator: "isBetween", values: [1] };

// A host restores filters from untrusted input through the entry's own parser and fields.
declare const fromUrl: unknown;
DataTableFilter.makeState(orderFields, DataTableFilter.parseColumnFilters(fromUrl, orderFields));

// The parser takes the entry's fields, whose icons are view functions, and no other field map.
declare const reactFields: {
  readonly status: { readonly kind: "text"; readonly label: "Status"; readonly icon: string };
};
// @ts-expect-error -- a string icon is no view function.
DataTableFilter.parseColumnFilters(fromUrl, reactFields);
