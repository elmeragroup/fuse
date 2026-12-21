import type { ReactNode } from "react";

/**
 * Structural slices of TanStack Table v9 objects. Each plain part types its `table`, `column`,
 * `header` or `row` prop as only the members it reads, picked from TanStack's exported feature
 * interfaces. A slice accepts the app's table whatever extra features it registered, and rejects
 * a table built without the feature. A part typed as `Table<TFeatures, TData>` with a constrained
 * generic does not work: inside the generic body the feature map stays an unresolved conditional
 * type, and `TFeatures` is invariant.
 *
 * The feature interfaces are generic over `<TFeatures, TData>` only for members this module does
 * not pick, so the picks are instantiated with the unconstrained bases.
 */
import type {
  Column_ColumnResizing,
  Column_ColumnSizing,
  Column_ColumnVisibility,
  ColumnDef_ColumnSizing,
  Column_RowSorting,
  ColumnSizingState,
  PaginationState,
  Row_RowSelection,
  RowData,
  Table_ColumnSizing,
  Table_RowPagination,
  Table_RowSelection,
  TableFeatures,
} from "@tanstack/react-table";

/**
 * A slice whose members are all optional, which still accepts an object that has none of them.
 * TypeScript rejects an object with no member in common with an all-optional type, a weak type, so
 * a table without the feature would not fit. Intersecting with `object` makes the type not weak.
 */
type OptionalMembers<T> = object & T;

/** An empty component registry, the default when an app registers no components of a kind. */
export type NoComponents = Record<never, never>;

/**
 * The `display` member of a TanStack column helper, from `createColumnHelper` or a table hook,
 * as the prebuilt display columns call it.
 */
export type DisplayColumnHelper<TDef, TColumn> = {
  readonly display: (column: TDef) => TColumn;
};

/** A column's sorting members, present when `rowSortingFeature` is registered. */
export type SortColumnSource = Pick<
  Column_RowSorting<TableFeatures, RowData>,
  "getCanSort" | "getIsSorted" | "getToggleSortingHandler"
>;

/**
 * The header members `DataTable.Header` reads. Sorting is optional, and it drives `aria-sort`.
 * `getSize` is present with `columnSizingFeature`, and it sizes the columns. The column's
 * `minSize`, `maxSize` and `getCanResize` bound a weighted column. The column's `table` holds the
 * live options `getCanResize` reads, which `table.setOptions` changes without a new header.
 */
export type HeaderSource = {
  readonly id: string;
  readonly colSpan: number;
  readonly isPlaceholder: boolean;
  readonly getSize?: () => number;
  readonly column: { readonly id: string } & Partial<Pick<SortColumnSource, "getCanSort" | "getIsSorted">> &
    Partial<Pick<Column_ColumnResizing, "getCanResize">> & {
      readonly columnDef?: OptionalMembers<Pick<ColumnDef_ColumnSizing, "minSize" | "maxSize">>;
      readonly table?: OptionalMembers<{
        readonly options?: OptionalMembers<{ readonly enableColumnResizing?: boolean | undefined }>;
      }>;
    };
};

/**
 * A column's sizing and resizing members, present when `columnSizingFeature` and
 * `columnResizingFeature` are registered. The bounds come from the column definition, and the
 * table's `setColumnSizing` writes a new width.
 */
export type ResizeColumnSource = { readonly id: string } & Pick<
  Column_ColumnSizing,
  "getSize" | "resetSize"
> &
  Pick<Column_ColumnResizing, "getCanResize"> & {
    readonly columnDef: OptionalMembers<Pick<ColumnDef_ColumnSizing, "minSize" | "maxSize">>;
    readonly table: Pick<Table_ColumnSizing, "setColumnSizing"> & Pick<SizingStateSource, "atoms" | "store">;
  };

/** The header members `DataTable.ResizeHandle` reads. A header with sub-headers groups columns. */
export type ResizeHeaderSource = {
  readonly subHeaders: ReadonlyArray<unknown>;
  readonly column: ResizeColumnSource;
};

/** The cell members `DataTable.Row` reads. */
export type CellSource = {
  readonly id: string;
};

/**
 * The row members `DataTable.Row` reads. Visibility and selection are optional. Without
 * `columnVisibilityFeature` every cell renders, and without `rowSelectionFeature` no row is
 * selected.
 */
export type RowSource<TCell extends CellSource> = {
  readonly id: string;
  readonly getAllCells: () => ReadonlyArray<TCell>;
  readonly getVisibleCells?: () => ReadonlyArray<TCell>;
  readonly getIsSelected?: () => boolean;
};

/**
 * `table.FlexRender`, which renders a header's or a cell's column-definition template. The plain
 * parts render through the table instance so they import no runtime value from TanStack.
 */
export type HeaderRenderSource<THeader> = {
  readonly FlexRender: (props: { readonly header: NoInfer<THeader> }) => ReactNode;
};

/** `table.FlexRender` for cells. See {@link HeaderRenderSource}. */
export type CellRenderSource<TCell> = {
  readonly FlexRender: (props: { readonly cell: NoInfer<TCell> }) => ReactNode;
};

/** A header group as `DataTable.Header` reads it, one `<thead>` row of headers. */
export type HeaderGroupSource = {
  readonly id: string;
  readonly headers: ReadonlyArray<HeaderSource>;
};

/**
 * The table members `DataTable.Header` reads. It is generic over the header group, not the
 * header, because TypeScript 7.1 infers no header type from a TanStack table when the header sits inside
 * the group inside the `getHeaderGroups` return type.
 */
export type HeaderGroupsSource<TGroup extends HeaderGroupSource> = {
  readonly getHeaderGroups: () => ReadonlyArray<TGroup>;
};

/** A TanStack table's state store, which `useTable` creates once per table. */
export type TableStoreSource = {
  readonly subscribe: (listener: () => void) => { readonly unsubscribe: () => void };
};

/**
 * The table members the column layout reads beside the header groups: the stored column widths,
 * present with `columnSizingFeature`, and the state store, whose subscription keeps
 * `DataTable.Root` current when the app's `useTable` selector leaves the widths out.
 */
export type SizingStateSource = {
  readonly atoms?: OptionalMembers<{ readonly columnSizing?: { readonly get: () => ColumnSizingState } }>;
  readonly store?: TableStoreSource;
};

/** The header type a header group holds. */
export type HeaderOf<TGroup extends HeaderGroupSource> = TGroup["headers"][number];

/**
 * The table members `DataTable.Body` reads. The visible leaf columns size the empty row. Without
 * `columnVisibilityFeature` every leaf column is visible. The page size sizes the loading state.
 * Without `rowPaginationFeature` it shows a fixed number of skeleton rows.
 */
export type RowsSource<TRow> = {
  readonly getRowModel: () => { readonly rows: ReadonlyArray<TRow> };
  readonly getAllLeafColumns: () => ReadonlyArray<unknown>;
  readonly getVisibleLeafColumns?: () => ReadonlyArray<unknown>;
  readonly atoms: OptionalMembers<{
    readonly pagination?: { readonly get: () => Pick<PaginationState, "pageSize"> };
  }>;
};

/** The table members `DataTable.Pagination` reads. */
export type PaginationSource = Pick<
  Table_RowPagination<TableFeatures, RowData>,
  "getPageCount" | "setPageIndex" | "setPageSize"
> & {
  readonly atoms: { readonly pagination: { readonly get: () => PaginationState } };
};

/** A column's visibility members, present when `columnVisibilityFeature` is registered. */
export type VisibilityColumnSource = { readonly id: string } & Pick<
  Column_ColumnVisibility,
  "getCanHide" | "getIsVisible" | "toggleVisibility"
>;

/** The table members `DataTable.ColumnToggle` reads. */
export type ColumnToggleSource<TColumn extends VisibilityColumnSource> = {
  readonly getAllLeafColumns: () => ReadonlyArray<TColumn>;
};

/** The table members `DataTable.SelectAll` reads, the current page and never unloaded rows. */
export type SelectAllSource = Pick<
  Table_RowSelection<TableFeatures, RowData>,
  "getIsAllPageRowsSelected" | "getIsSomePageRowsSelected" | "toggleAllPageRowsSelected"
>;

/**
 * The table option `selectColumn`'s header reads to tell whether a selection holds one row. The
 * option may also be a predicate over the table's own row type, which the header does not call.
 */
export type SelectionModeSource = {
  readonly options: OptionalMembers<{ readonly enableMultiRowSelection?: unknown }>;
};

/** The row members `DataTable.SelectRow` reads. */
export type SelectRowSource = Pick<Row_RowSelection, "getCanSelect" | "getIsSelected" | "toggleSelected">;
