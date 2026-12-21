/**
 * The DataTable's engine: TanStack Table's core, behind plain data. It is the package's one importer
 * of `@tanstack/table-core`, and nothing it returns or takes names a TanStack type, so the public
 * modules and fuse-core stay free of them.
 *
 * Each call builds one fresh table from the consumer's state, which it controls slice by slice,
 * reads what it needs, and drops the table. `derive` reads rows, columns, their widths, the row
 * count, the selection and the facets. `filterRows` reads only the rows the filters keep and the facets. `apply` runs one of
 * TanStack's mutators, captures the updater it hands the slice's change handler, and resolves it
 * against the state it was given. TanStack's own resets stay off, through `autoResetAll: false`:
 * the DataTable's reducer owns every reset.
 *
 * The table names each column by its id behind `COLUMN_PREFIX`, so no public id meets an id TanStack
 * reserves, such as its global facet's `__global__`. Every id the engine takes or returns is the
 * public one, the sorting's, the column visibility's and the column sizing's keys included.
 *
 * The table uses table-core's store bindings with `schedule` replaced by a no-op. Each memoized
 * row model queues an `onAfterUpdate` callback through `schedule`, which would outlive the call and
 * run against a table nothing reads again. The bindings' `addSubscription` and `unmount`, which
 * throw, run only for wrapped external atoms, which these bindings turn off.
 */
import {
  columnFacetingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  constructTable,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from "@tanstack/table-core";
import type { ColumnDef, Updater } from "@tanstack/table-core";
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings";

import { createDataTableFilterFn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fn";
import type { MatchOptions } from "@elmeragroup/fuse-core/components/data-table-filter/filter-match";
import type { DataTableFilterState } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";

/** One sorted column, first in the list sorts first. */
export type EngineSort = { readonly id: string; readonly desc: boolean };

/** The page on screen and the rows a page holds. */
export type EnginePagination = { readonly pageIndex: number; readonly pageSize: number };

/** The selected rows' ids, each `true`, as TanStack's `RowSelectionState`. */
export type EngineSelectionState = { readonly [rowId: string]: true };

/** Each column's visibility, by column id. */
export type EngineFlags = { readonly [id: string]: boolean };

/**
 * Each saved column width in px at a 16px root, by column id, as TanStack's `ColumnSizingState`.
 */
export type EngineSizes = { readonly [id: string]: number };

/** The slices the engine controls. */
export type EngineState = {
  readonly sorting: ReadonlyArray<EngineSort>;
  readonly pagination: EnginePagination;
  readonly columnFilters: DataTableFilterState;
  readonly rowSelection: EngineSelectionState;
  /** Each column's visibility, by column id. A column the map leaves out shows. */
  readonly columnVisibility: EngineFlags;
  /** Each saved column width, by column id. A column the map leaves out takes its `size`. */
  readonly columnSizing: EngineSizes;
};

/**
 * The facets a filter's editor reads: each value's count, the lowest and highest number, or none,
 * so the engine reads a column's rows for its facets only when an editor shows them.
 */
export type EngineFacetKind = "counts" | "range" | "none";

/**
 * How a filter reads a column: how its values match, which values a row counts toward in the
 * facets, and which facets it takes.
 *
 * @template Row - The table's row type.
 */
export type EngineFilter<Row> = {
  readonly match: MatchOptions;
  /** The values a row counts toward, TanStack's `getUniqueValues`. The cell itself when left out. */
  readonly uniqueValues?: ((row: Row) => ReadonlyArray<unknown>) | undefined;
  /** The facets the column takes. */
  readonly facet: EngineFacetKind;
};

/**
 * One column's facets, among the rows every other filter keeps: each value's count, or the lowest
 * and highest number, `undefined` when no row holds a number.
 */
export type EngineFacet =
  | { readonly kind: "counts"; readonly counts: ReadonlyMap<unknown, number> }
  | { readonly kind: "range"; readonly range: readonly [number, number] | undefined };

/**
 * One column: its id, how it reads a row, whether it sorts, and how a filter on it matches. A
 * column with `filter` takes Fuse's filter values.
 *
 * @template Row - The table's row type.
 */
export type EngineColumn<Row> = {
  readonly id: string;
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a column's value is untyped, as TanStack reads it; the cells parse it through core's cellValueOf
  readonly read: (row: Row) => unknown;
  readonly sortable: boolean;
  /** Whether a visibility toggle may hide the column. */
  readonly hideable: boolean;
  /**
   * The column's width in px at a 16px root, and its bounds, TanStack's 150, 20 and
   * `MAX_SAFE_INTEGER` when unset.
   */
  readonly size?: number | undefined;
  readonly minSize?: number | undefined;
  readonly maxSize?: number | undefined;
  /** Whether the column may resize, as TanStack's `enableResizing`. */
  readonly resizable?: boolean | undefined;
  readonly filter?: EngineFilter<Row> | undefined;
};

/** How the table sorts: the host or TanStack, with removal and multi-sort options. */
export type EngineSorting = {
  readonly manual: boolean;
  readonly removal: boolean;
  readonly multi: boolean;
  readonly maxMultiSortColCount?: number | undefined;
};

/**
 * Which rows the user may select, and whether a selection may hold more than one row.
 *
 * @template Row - The table's row type.
 */
export type EngineSelection<Row> = {
  readonly canSelect: ((row: Row) => boolean) | undefined;
  readonly multi: boolean;
};

/**
 * Who pages the rows: the table, `client`, the server, `manual`, or nobody, which shows every row.
 */
export type EnginePaging = "client" | "manual" | "none";

/**
 * Everything one call reads: the setup the definition fixes, the rows and the state.
 *
 * @template Row - The table's row type.
 */
export type EngineInput<Row> = {
  readonly getRowId: (row: Row) => string;
  /** The table's own columns, whose values each row carries. */
  readonly columns: ReadonlyArray<EngineColumn<Row>>;
  /** The columns only a filter reads, which count and match rows but add no value to a row. */
  readonly filterColumns: ReadonlyArray<EngineColumn<Row>>;
  readonly sorting: EngineSorting | undefined;
  readonly selection: EngineSelection<Row>;
  readonly paging: EnginePaging;
  /** Whether the table's columns may resize, as TanStack's `enableColumnResizing`. */
  readonly resizing: boolean;
  readonly data: ReadonlyArray<Row>;
  readonly state: EngineState;
};

/**
 * A row on the current page.
 *
 * @template Row - The table's row type.
 */
export type EngineRow<Row> = {
  readonly id: string;
  readonly original: Row;
  /** Each of the table's own columns' value, by column id. */
  readonly values: ReadonlyMap<string, unknown>;
  readonly selected: boolean;
  /** Whether the user may select the row. */
  readonly canSelect: boolean;
};

/** A column's sort state, visibility and width. */
export type EngineColumnState = {
  readonly id: string;
  readonly canSort: boolean;
  readonly sorted: "asc" | "desc" | false;
  readonly visible: boolean;
  readonly canHide: boolean;
  /**
   * Its width in px at a 16px root, as TanStack's `getSize` reads it: the saved width, else its
   * `size`, in its bounds.
   */
  readonly size: number;
  /** Whether the column may resize, as TanStack's `getCanResize`. */
  readonly canResize: boolean;
};

/**
 * How much of the page shown is selected, among the rows the user may select: `all` of them,
 * `some`, or `none`. A page with no row the user may select reads `none`.
 */
export type EnginePageSelection = "all" | "some" | "none";

/**
 * What the engine reads from a table.
 *
 * @template Row - The table's row type.
 */
export type EngineSnapshot<Row> = {
  /** The rows on the current page, sorted and filtered. */
  readonly rows: ReadonlyArray<EngineRow<Row>>;
  readonly columns: ReadonlyArray<EngineColumnState>;
  /** The rows the filters keep, before paging. */
  readonly rowCount: number;
  /** The page index the rows were read at. */
  readonly pageIndex: number;
  readonly pageSelection: EnginePageSelection;
  /** The ids of the data's rows that are selected, in data order. */
  readonly selectedRowIds: ReadonlyArray<string>;
  /**
   * For each filtered column, each value's count among the rows every other filter keeps, as
   * TanStack's faceted unique values count them, and the number range its filter asks for.
   */
  readonly facets: ReadonlyMap<string, EngineFacet>;
};

/**
 * A change `apply` makes through one of TanStack's mutators. A page move needs none: the DataTable
 * resolves it from the page status it shows. A page-size pick keeps the top row of the page
 * `pageIndexAt` names, which it reads from the count of rows the filters keep, as `derive` does.
 * The count is a function, so a server-paged table, whose total is the server's, never counts.
 */
export type EngineAction =
  | { readonly _tag: "toggleSort"; readonly columnId: string; readonly multi: boolean }
  | {
      readonly _tag: "setPageSize";
      readonly size: number;
      readonly pageIndexAt: (rowCount: () => number) => number;
    }
  | { readonly _tag: "toggleRow"; readonly rowId: string; readonly selected: boolean }
  | {
      readonly _tag: "togglePageRows";
      readonly selected: boolean;
      /** The page whose rows toggle, from the count of rows the filters keep, as `derive` reads it. */
      readonly pageIndexAt: (rowCount: number) => number;
    }
  | { readonly _tag: "toggleVisibility"; readonly columnId: string; readonly visible: boolean };

/** The updaters a mutator handed the change handlers, at most one per slice. */
type Captured = {
  sorting?: Updater<Array<EngineSort>>;
  pagination?: Updater<EnginePagination>;
  rowSelection?: Updater<Record<string, true>>;
  columnVisibility?: Updater<Record<string, boolean>>;
};

const resolve = <T>(updater: Updater<T> | undefined, previous: T): T =>
  updater === undefined ? previous : updater instanceof Function ? updater(previous) : updater;

/** table-core's store bindings without their microtask, so a call leaves no work behind. */
const bindings = () => ({ ...storeReactivityBindings(), schedule: () => undefined });

const features = () =>
  tableFeatures({
    coreReactivityFeature: bindings(),
    rowSortingFeature,
    rowPaginationFeature,
    rowSelectionFeature,
    columnVisibilityFeature,
    columnSizingFeature,
    columnResizingFeature,
    columnFilteringFeature,
    columnFacetingFeature,
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    filteredRowModel: createFilteredRowModel(),
    facetedRowModel: createFacetedRowModel(),
    facetedUniqueValues: createFacetedUniqueValues(),
    facetedMinMaxValues: createFacetedMinMaxValues(),
    sortFns,
  });

type Features = ReturnType<typeof features>;

/**
 * A row as the table holds it. TanStack takes objects or arrays only, and the consumer's row type
 * is any type, so each row travels in a box.
 */
type Boxed<Row> = { readonly row: Row };

/** The prefix of each column's id inside the table. */
const COLUMN_PREFIX = "fuse:";

const tableId = (id: string): string => `${COLUMN_PREFIX}${id}`;

/** The sorting as the table holds it, under the prefixed column ids. */
const tableSorting = (sorting: ReadonlyArray<EngineSort>): Array<EngineSort> =>
  sorting.map((sort) => ({ id: tableId(sort.id), desc: sort.desc }));

/** A column id read back from the table, its public one. */
const publicId = (id: string): string => (id.startsWith(COLUMN_PREFIX) ? id.slice(COLUMN_PREFIX.length) : id);

/** A sort read back from the table, under its public column id. */
const publicSort = (sort: EngineSort): EngineSort => ({ id: publicId(sort.id), desc: sort.desc });

/** The column visibility as the table holds it, under the prefixed column ids. */
const tableVisibility = (visibility: EngineFlags): Record<string, boolean> =>
  Object.fromEntries(Object.entries(visibility).map(([id, visible]) => [tableId(id), visible]));

/** The column visibility read back from the table, under the public column ids, as a plain object. */
const publicVisibility = (visibility: Record<string, boolean>): EngineFlags =>
  Object.fromEntries(Object.entries(visibility).map(([id, visible]) => [publicId(id), visible]));

/** The column sizing as the table holds it, under the prefixed column ids. */
const tableSizing = (sizing: EngineSizes): Record<string, number> =>
  Object.fromEntries(Object.entries(sizing).map(([id, size]) => [tableId(id), size]));

/** The size and bounds a column def sets, each one TanStack's default when left out. */
type ColumnSizes = Partial<
  Pick<ColumnDef<Features, Boxed<unknown>, unknown>, "size" | "minSize" | "maxSize">
>;

/**
 * A column's size and bounds as its column def takes them. One left out stays out, so TanStack
 * reads its own default.
 */
const sizesOf = <Row>(column: EngineColumn<Row>): ColumnSizes => {
  const sizes: ColumnSizes = {};
  if (column.size !== undefined) sizes.size = column.size;
  if (column.minSize !== undefined) sizes.minSize = column.minSize;
  if (column.maxSize !== undefined) sizes.maxSize = column.maxSize;
  return sizes;
};

/** A column definition's filter members, from how the filter reads the column. */
const filterDefOf = <Row>(filter: EngineFilter<Row> | undefined) => {
  if (filter === undefined) return { enableColumnFilter: false };
  const { uniqueValues } = filter;
  const filterFn = createDataTableFilterFn(filter.match);
  return uniqueValues === undefined
    ? { filterFn }
    : { filterFn, getUniqueValues: (boxed: Boxed<Row>) => [...uniqueValues(boxed.row)] };
};

/** What `build` reads: an input whose row ids may read each row's index, as TanStack's own do. */
type BuildInput<Row> = Omit<EngineInput<Row>, "getRowId"> & {
  readonly getRowId: (row: Row, index: number) => string;
};

/**
 * Builds a fresh table over the input, with change handlers that record the updaters into
 * `captured`.
 */
const build = <Row>(input: BuildInput<Row>, captured: Captured) => {
  const { state, paging, sorting, selection, resizing, getRowId } = input;
  const { canSelect } = selection;
  const all = [...input.columns, ...input.filterColumns];
  const columns: Array<ColumnDef<Features, Boxed<Row>, unknown>> = all.map((column) => ({
    id: tableId(column.id),
    accessorFn: (boxed) => column.read(boxed.row),
    enableSorting: column.sortable,
    enableHiding: column.hideable,
    enableResizing: column.resizable ?? true,
    ...sizesOf(column),
    ...filterDefOf(column.filter),
  }));
  return constructTable<Features, Boxed<Row>>({
    features: features(),
    columns,
    data: input.data.map((row) => ({ row })),
    getRowId: (boxed, index) => getRowId(boxed.row, index),
    autoResetAll: false,
    enableSorting: sorting !== undefined,
    manualSorting: sorting?.manual ?? false,
    enableSortingRemoval: sorting?.removal ?? true,
    enableMultiSort: sorting?.multi ?? true,
    // TanStack's own cap when the definition names none.
    maxMultiSortColCount: sorting?.maxMultiSortColCount ?? Number.MAX_SAFE_INTEGER,
    // A table nobody pages shows every row, as TanStack's paginated model does under manual paging.
    manualPagination: paging !== "client",
    enableRowSelection: canSelect === undefined ? true : (row) => canSelect(row.original.row),
    enableMultiRowSelection: selection.multi,
    enableColumnResizing: resizing,
    state: {
      sorting: tableSorting(state.sorting),
      pagination: { ...state.pagination },
      columnFilters: state.columnFilters.map((entry) => ({ id: tableId(entry.id), value: entry.value })),
      rowSelection: { ...state.rowSelection },
      columnVisibility: tableVisibility(state.columnVisibility),
      columnSizing: tableSizing(state.columnSizing),
    },
    onSortingChange: (updater) => {
      captured.sorting = updater;
    },
    onPaginationChange: (updater) => {
      captured.pagination = updater;
    },
    onRowSelectionChange: (updater) => {
      captured.rowSelection = updater;
    },
    onColumnVisibilityChange: (updater) => {
      captured.columnVisibility = updater;
    },
  });
};

/**
 * The rows the filters keep, before sorting and paging. It reads only the filtered columns.
 *
 * @template Row - The table's row type.
 * @param input - The setup, rows and state.
 * @returns The row count.
 */
export const filteredRowCount = <Row>(input: EngineInput<Row>): number =>
  build(input, {}).getFilteredRowModel().rows.length;

type Table<Row> = ReturnType<typeof build<Row>>;

/**
 * The pieces of state `apply` returns: the slices a mutator may change.
 */
export type EngineChange = Pick<EngineState, "sorting" | "pagination" | "rowSelection" | "columnVisibility">;

/**
 * Each filtered column's facets, the table's and the filter's own, as its filter asks for them: each
 * value's count among the rows every other filter keeps, or the number range. A column whose filter
 * takes none is not read for facets.
 */
const columnFacets = <Row>(table: Table<Row>, input: BuildInput<Row>): ReadonlyMap<string, EngineFacet> =>
  new Map(
    [...input.columns, ...input.filterColumns].flatMap(
      (column): ReadonlyArray<readonly [string, EngineFacet]> => {
        const kind = column.filter?.facet ?? "none";
        const tableColumn = kind === "none" ? undefined : table.getColumn(tableId(column.id));
        if (tableColumn === undefined) return [];
        switch (kind) {
          case "counts":
            return [[column.id, { kind, counts: tableColumn.getFacetedUniqueValues() }]];
          case "range":
            return [[column.id, { kind, range: tableColumn.getFacetedMinMaxValues() }]];
          case "none":
            return [];
        }
      }
    )
  );

/**
 * Reads the table the input describes, at the page index `pageIndexAt` gives for the rows the
 * filters keep. The table counts those rows before it sorts them, and reads the page from the same
 * table, so each row's values are read once.
 *
 * @template Row - The table's row type.
 * @param input - The setup, rows and state.
 * @param pageIndexAt - The page index to read at, from the filtered row count.
 * @returns The current page's rows, the columns' sort state, the counts and the facets.
 */
/**
 * Builds the table the input describes and moves it to the page index `pageIndexAt` gives for the
 * rows the filters keep. The table counts those rows before it sorts them.
 */
const buildAtPage = <Row>(
  input: EngineInput<Row>,
  captured: Captured,
  pageIndexAt: (rowCount: number) => number
) => {
  const table = build(input, captured);
  const rowCount = table.getFilteredRowModel().rows.length;
  const pageIndex = pageIndexAt(rowCount);
  if (pageIndex !== input.state.pagination.pageIndex) {
    // Only the pagination slice changes, so the filtered and sorted models keep their memos.
    table.setOptions((options) => ({
      ...options,
      state: { ...options.state, pagination: { ...input.state.pagination, pageIndex } },
    }));
  }
  return { table, rowCount, pageIndex };
};

/** How much of the page shown is selected, as TanStack's page checks read it. */
const pageSelectionOf = <Row>(table: Table<Row>): EnginePageSelection =>
  table.getIsAllPageRowsSelected() ? "all" : table.getIsSomePageRowsSelected() ? "some" : "none";

/**
 * Reads the table the input describes, at the page index `pageIndexAt` gives for the rows the
 * filters keep. The table counts those rows before it sorts them, and reads the page from the same
 * table, so each row's values are read once.
 *
 * @template Row - The table's row type.
 * @param input - The setup, rows and state.
 * @param pageIndexAt - The page index to read at, from the filtered row count.
 * @returns The current page's rows, the columns' state, the counts, the selection and the facets.
 */
export const derive = <Row>(
  input: EngineInput<Row>,
  pageIndexAt: (rowCount: number) => number
): EngineSnapshot<Row> => {
  const { table, rowCount, pageIndex } = buildAtPage(input, {}, pageIndexAt);
  const rows = table.getRowModel().rows.map((row) => ({
    id: row.id,
    original: row.original.row,
    values: new Map(input.columns.map((column) => [column.id, row.getValue(tableId(column.id))] as const)),
    selected: row.getIsSelected(),
    canSelect: row.getCanSelect(),
  }));
  const columns = input.columns.map((column) => {
    const tableColumn = table.getColumn(tableId(column.id));
    return {
      id: column.id,
      canSort: tableColumn?.getCanSort() ?? false,
      sorted: tableColumn?.getIsSorted() ?? false,
      visible: tableColumn?.getIsVisible() ?? true,
      canHide: tableColumn?.getCanHide() ?? false,
      size: tableColumn?.getSize() ?? 0,
      canResize: tableColumn?.getCanResize() ?? false,
    };
  });
  return {
    rows,
    columns,
    rowCount,
    pageIndex,
    pageSelection: pageSelectionOf(table),
    selectedRowIds: table.getSelectedRowModel().rows.map((row) => row.id),
    facets: columnFacets(table, input),
  };
};

/**
 * What `filterRows` reads: the rows the filters keep and the facets.
 *
 * @template Row - The table's row type.
 */
export type EngineMatch<Row> = {
  /** The rows every filter keeps, in their order. */
  readonly rows: ReadonlyArray<Row>;
  /** As `EngineSnapshot`'s. */
  readonly facets: ReadonlyMap<string, EngineFacet>;
};

/**
 * Filters rows through a table of filter columns alone, for a filter without a DataTable. The table
 * neither sorts nor pages, and its rows take their index as their id, as TanStack's do by default.
 *
 * @template Row - The table's row type.
 * @param columns - The filter's columns.
 * @param data - The rows.
 * @param columnFilters - The filters.
 * @returns The rows the filters keep and the facets.
 */
export const filterRows = <Row>(
  columns: ReadonlyArray<EngineColumn<Row>>,
  data: ReadonlyArray<Row>,
  columnFilters: DataTableFilterState
): EngineMatch<Row> => {
  const input: BuildInput<Row> = {
    getRowId: (_row, index) => String(index),
    columns: [],
    filterColumns: columns,
    sorting: undefined,
    selection: { canSelect: undefined, multi: true },
    paging: "none",
    resizing: false,
    data,
    state: {
      sorting: [],
      pagination: { pageIndex: 0, pageSize: 1 },
      columnFilters,
      rowSelection: {},
      columnVisibility: {},
      columnSizing: {},
    },
  };
  const table = build(input, {});
  return {
    rows: table.getFilteredRowModel().rows.map((row) => row.original.row),
    facets: columnFacets(table, input),
  };
};

/**
 * Runs one of TanStack's mutators on the table the input describes and resolves the updater it
 * produces against the input's state, at the page index a page-size pick names. A page's selection
 * toggles on the page `pageIndexAt` names, as `derive` shows it. A slice stays the same object when
 * TanStack calls no updater for it, as for a column that cannot hide. An updater that runs makes a
 * new object even when it changes nothing, as when it deselects a row that is not selected.
 *
 * @template Row - The table's row type.
 * @param input - The setup, rows and state.
 * @param action - The change.
 * @returns The next sorting, pagination, row selection and column visibility.
 */
export const apply = <Row>(input: EngineInput<Row>, action: EngineAction): EngineChange => {
  const captured: Captured = {};
  const table =
    action._tag === "togglePageRows"
      ? buildAtPage(input, captured, action.pageIndexAt).table
      : build(input, captured);
  // TanStack's page-size updater reads only the pagination it is handed, so it resolves at the page
  // the pick names, and the table keeps its own.
  const pagination =
    action._tag === "setPageSize"
      ? {
          ...input.state.pagination,
          pageIndex: action.pageIndexAt(() => table.getFilteredRowModel().rows.length),
        }
      : input.state.pagination;
  switch (action._tag) {
    case "toggleSort":
      table.getColumn(tableId(action.columnId))?.toggleSorting(undefined, action.multi);
      break;
    case "setPageSize":
      table.setPageSize(action.size);
      break;
    case "toggleRow": {
      // A row the data does not hold, or one the user may not select, keeps its state, as React
      // Fuse's checkbox for it is missing or disabled.
      const row = table.getCoreRowModel().rowsById[action.rowId];
      if (row?.getCanSelect() === true) row.toggleSelected(action.selected);
      break;
    }
    case "togglePageRows":
      table.toggleAllPageRowsSelected(action.selected);
      break;
    case "toggleVisibility":
      table.getColumn(tableId(action.columnId))?.toggleVisibility(action.visible);
      break;
  }
  return {
    sorting:
      captured.sorting === undefined
        ? input.state.sorting
        : resolve(captured.sorting, tableSorting(input.state.sorting)).map(publicSort),
    pagination: resolve(captured.pagination, pagination),
    rowSelection:
      captured.rowSelection === undefined
        ? input.state.rowSelection
        : // TanStack's maps have no prototype, and the state holds plain objects.
          { ...resolve(captured.rowSelection, { ...input.state.rowSelection }) },
    columnVisibility:
      captured.columnVisibility === undefined
        ? input.state.columnVisibility
        : publicVisibility(resolve(captured.columnVisibility, tableVisibility(input.state.columnVisibility))),
  };
};
