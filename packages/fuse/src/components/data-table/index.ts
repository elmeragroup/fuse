/**
 * Server-visible namespace for `DataTable`, the plain parts.
 * The implementations stay client modules; this file has no directive,
 * so a server component can read each part instead of dotting into a client reference.
 */
import { DataTableBody, DataTableContent, DataTableHeader, DataTableRoot, DataTableRow } from "./data-table";
import {
  DataTableCurrency,
  DataTableDate,
  DataTableDateTime,
  DataTableNumber,
  DataTableText,
} from "./data-table-cells";
import { DataTableColumnToggle } from "./data-table-column-toggle";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableResizeHandle } from "./data-table-resize-handle";
import { DataTableRowActions } from "./data-table-row-actions";
import { DataTableSelectAll, DataTableSelectRow } from "./data-table-selection";
import { DataTableSortButton } from "./data-table-sort-button";

export const DataTable = {
  Content: DataTableContent,
  Root: DataTableRoot,
  Header: DataTableHeader,
  Body: DataTableBody,
  Row: DataTableRow,
  Pagination: DataTablePagination,
  SortButton: DataTableSortButton,
  ResizeHandle: DataTableResizeHandle,
  ColumnToggle: DataTableColumnToggle,
  SelectAll: DataTableSelectAll,
  SelectRow: DataTableSelectRow,
  RowActions: DataTableRowActions,
  Text: DataTableText,
  Number: DataTableNumber,
  Date: DataTableDate,
  DateTime: DataTableDateTime,
  Currency: DataTableCurrency,
};
