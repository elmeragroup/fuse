// This file is the source entry for `@elmeragroup/fuse/data-table`. It contains only explicit named
// re-exports, with no `export *`, local declarations or directives. The exports and barrel generators read
// this file, so change `package.json#exports` and `src/index.ts` only through them. It is a subpath only: it
// imports the optional `@tanstack/react-table` peer, so the root barrel leaves it out, as
// `OPTIONAL_PEER_ENTRIES` in `scripts/entries.ts` lists. It exports no public recipe.
export { DataTable } from "./components/data-table";
export { createFuseTableHook } from "./components/data-table/create-fuse-table-hook";
export type {
  CreateFuseTableHookOptions,
  CreateFuseTableHookResult,
  FuseCellComponents,
  FuseHeaderComponents,
  FuseTableComponents,
} from "./components/data-table/create-fuse-table-hook";
export { selectColumn } from "./components/data-table/select-column";
export type {
  SelectColumnDef,
  SelectColumnHelper,
  SelectColumnOptions,
} from "./components/data-table/select-column";
export { actionsColumn } from "./components/data-table/actions-column";
export type {
  ActionsColumnDef,
  ActionsColumnHelper,
  ActionsColumnOptions,
} from "./components/data-table/actions-column";
export type {
  DataTableBodyProps,
  DataTableContentProps,
  DataTableHeaderProps,
  DataTableRootProps,
  DataTableRowProps,
} from "./components/data-table/data-table";
export type {
  DataTableCurrencyProps,
  DataTableDateProps,
  DataTableDateTimeProps,
  DataTableNumberProps,
  DataTableTextProps,
} from "./components/data-table/data-table-cells";
export type { DataTableColumnToggleProps } from "./components/data-table/data-table-column-toggle";
export type { DataTablePaginationProps } from "./components/data-table/data-table-pagination";
export type {
  PageStatus,
  PaginationTotal,
} from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
export {
  CurrencyCell,
  DateCell,
  DateTimeCell,
  NumberCell,
  TextCell,
} from "./components/data-table/data-table-registered";
export type {
  CurrencyCellProps,
  DateCellProps,
  DateTimeCellProps,
  NumberCellProps,
  RegisteredColumnToggleProps,
  RegisteredContentProps,
  RegisteredPaginationProps,
  RegisteredResizeHandleProps,
  RegisteredRowProps,
  RegisteredSortButtonProps,
  TextCellProps,
} from "./components/data-table/data-table-registered";
export type { DataTableResizeHandleProps } from "./components/data-table/data-table-resize-handle";
export type { DataTableRowActionsProps } from "./components/data-table/data-table-row-actions";
export type {
  DataTableSelectAllProps,
  DataTableSelectRowProps,
} from "./components/data-table/data-table-selection";
export type { DataTableSortButtonProps } from "./components/data-table/data-table-sort-button";
