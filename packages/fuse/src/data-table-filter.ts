// This file is the source entry for `@elmeragroup/fuse/data-table-filter`. It contains only explicit named
// re-exports, with no `export *`, local declarations or directives. The exports and barrel generators read
// this file, so change `package.json#exports` and `src/index.ts` only through them. It is a subpath only. Its
// types read the optional `@tanstack/react-table` peer, so the root barrel leaves it out, through
// `OPTIONAL_PEER_ENTRIES` in `scripts/entries.ts`. It exports no public recipe.
export { DataTableFilter } from "./components/data-table-filter";
export type {
  DataTableFilterBarProps,
  DataTableFilterChipProps,
  DataTableFilterChipsProps,
  DataTableFilterClearProps,
  DataTableFilterOperatorProps,
  DataTableFilterRemoveProps,
  DataTableFilterSubjectProps,
  DataTableFilterTriggerProps,
  DataTableFilterValueProps,
} from "./components/data-table-filter/data-table-filter-bar";
export type {
  DataTableFilterContentProps,
  DataTableFilterFieldListProps,
} from "./components/data-table-filter/data-table-filter-content";
export type {
  DataTableFilterDateEditorProps,
  DataTableFilterKindEditorProps,
  DateEditorState,
} from "./components/data-table-filter/data-table-filter-editors";
export { DataTableFilterCompositionError } from "./components/data-table-filter/data-table-filter-error";
export type { DataTableFilterCompositionRule } from "./components/data-table-filter/data-table-filter-error";
export type { DataTableFilterRootProps } from "./components/data-table-filter/data-table-filter";
export {
  useDataTableFilter,
  useDataTableFilterChip,
} from "./components/data-table-filter/data-table-filter-context";
export type {
  ChipFilter,
  DataTableFilterContextValue,
  FacetReader,
} from "./components/data-table-filter/data-table-filter-context";
export type {
  ColumnFiltersAtomSource,
  FilterColumnSource,
  FilterTableSource,
} from "./components/data-table-filter/data-table-filter-source";
export type {
  DataTableFilterEditorProps,
  DataTableFilterValueContentProps,
} from "./components/data-table-filter/data-table-filter-value-content";
export type {
  DataTableFilterValuesActionProps,
  DataTableFilterValuesFooterProps,
} from "./components/data-table-filter/data-table-filter-values-footer";
export type { DatePresetKey } from "@elmeragroup/fuse-core/components/data-table-filter/date-presets";
export { defineFilterFields } from "./components/data-table-filter/filter-fields";
export type {
  BooleanFilterField,
  DateFilterField,
  FilterFacets,
  FilterField,
  FilterFieldMap,
  FilterFields,
  FilterOption,
  MultiOptionFilterField,
  NumberFilterField,
  OptionFilterField,
  TextFilterField,
} from "./components/data-table-filter/filter-fields";
export { createDataTableFilterFn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fn";
export type { DataTableFilterFn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fn";
export {
  calendarDateIn,
  matchesFilter,
  normalizeText,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-match";
export type { MatchOptions } from "@elmeragroup/fuse-core/components/data-table-filter/filter-match";
export { OPERATORS } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
export type {
  DataTableFilterEntry,
  DataTableFilterState,
  FilterKind,
  FilterOperator,
  FilterValue,
  IsoDate,
  OperatorTarget,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
export { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
