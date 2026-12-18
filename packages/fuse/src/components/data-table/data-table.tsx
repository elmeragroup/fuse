"use client";

import { Fragment, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import type { ComponentProps, CSSProperties, MouseEvent, ReactElement, ReactNode } from "react";

import { trackWidth } from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type {
  ColumnWeights,
  TableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import { skeletonRowCount } from "@elmeragroup/fuse-core/components/data-table/skeleton-row-count";
import { pressesRegion } from "@elmeragroup/fuse-core/dom/own-click";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { pxToRem } from "@elmeragroup/fuse-core/theme/css-values";
import type { RemLength } from "@elmeragroup/fuse-core/theme/css-values";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { definedProps } from "../../internal/defined-props";
import { Skeleton } from "../skeleton/skeleton";
import { Table } from "../table/table";
import type { TableRootProps } from "../table/table";
import { WeightedTableMinWidthContext } from "../table/table-container";
import {
  ColumnOrderContext,
  rootLayout,
  rootLayoutOf,
  SizedHead,
  TableLayoutContext,
  tableIdentity,
} from "./data-table-head-name";
import { createLayoutCache, tableLayoutOf } from "./data-table-layout";
import type {
  CellRenderSource,
  CellSource,
  HeaderGroupSource,
  HeaderGroupsSource,
  HeaderOf,
  HeaderRenderSource,
  HeaderSource,
  RowSource,
  RowsSource,
  SizingStateSource,
} from "./data-table-source";

const {
  emptyCell,
  emptyMessage,
  head,
  skeleton,
  row: rowClass,
  sizedColgroup,
  sizedColumn,
  sizedHeader,
  sizedTable,
} = dataTableVariants();

/** The cell type a row's `getAllCells()` returns. */
type CellOf<TRow> = TRow extends RowSource<infer TCell> ? TCell : never;

function ariaSort(column: HeaderSource["column"]): "ascending" | "descending" | "none" | undefined {
  if (column.getCanSort?.() !== true) {
    return undefined;
  }
  const sorted = column.getIsSorted?.();
  return sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none";
}

/**
 * Header rows over any header renderer, after the `<colgroup>` of a sized table. The layout comes
 * from the `DataTable.Root` around them for the same table, or from the table alone, without
 * weights, outside one.
 */
function HeaderRows<TGroup extends HeaderGroupSource>({
  table,
  renderHeader,
  className,
  ...props
}: ComponentProps<"thead"> & {
  table: HeaderGroupsSource<TGroup> & SizingStateSource;
  renderHeader: (header: HeaderOf<TGroup>) => ReactNode;
}): ReactElement {
  const root = rootLayoutOf(useContext(TableLayoutContext), table);
  const layout = root === undefined ? tableLayoutOf(table, undefined) : root.layout;
  const headerGroups = table.getHeaderGroups();
  const Head = layout === undefined ? Table.Head : SizedHead;
  const headClass = head({ sized: layout !== undefined });
  const leafGroup = headerGroups.at(-1);
  const thead = (
    <Table.Header
      data-slot="data-table-header"
      {...definedProps({ className: layout === undefined ? className : cn(sizedHeader(), className) })}
      {...props}>
      {headerGroups.map((group) => (
        <Table.Row key={group.id}>
          {group.headers.map((header) => (
            <Head
              key={header.id}
              colSpan={header.colSpan}
              className={headClass}
              {...definedProps({
                "aria-sort": ariaSort(header.column),
                // `DataTable.ResizeHandle` measures a sized table's leaf header cells by column id.
                "data-column-id": layout !== undefined && group === leafGroup ? header.column.id : undefined,
              })}>
              {header.isPlaceholder ? null : renderHeader(header)}
            </Head>
          ))}
        </Table.Row>
      ))}
    </Table.Header>
  );
  // An unsized table returns the `<thead>` alone, so its `useId` values stay as they were.
  if (layout === undefined) {
    return thead;
  }
  return (
    <>
      <colgroup className={sizedColgroup()}>
        {layout.tracks.map((track) => (
          // `DataTable.ResizeHandle` finds its column's `<col>` by `data-column-id` to preview a drag.
          <col
            key={track.id}
            data-column-id={track.id}
            className={sizedColumn()}
            style={{ "--_data-table-column": trackWidth(track) }}
          />
        ))}
      </colgroup>
      {thead}
    </>
  );
}

/** What the body shows when there are no rows. */
type BodyState = {
  /**
   * Renders skeleton rows while there are no rows yet, and marks the table busy through
   * `Content`.
   */
  loading?: boolean;
  /** The empty row's content. Name what is missing. Defaults to the localized "No results.". */
  empty?: ReactNode;
};

/** The number of columns a full-width row spans, which is the visible leaf columns. */
function visibleColumnCount(table: RowsSource<unknown>): number {
  return (table.getVisibleLeafColumns?.() ?? table.getAllLeafColumns()).length;
}

/** The page size, or `undefined` for a table without `rowPaginationFeature`. */
function pageSizeOf(table: RowsSource<unknown>): number | undefined {
  return table.atoms.pagination?.get().pageSize;
}

/** The body of a table's current row model over any row renderer. */
function BodyRows<TRow extends { readonly id: string }>({
  table,
  loading,
  empty,
  renderRow,
  ...props
}: ComponentProps<"tbody"> &
  BodyState & {
    table: RowsSource<TRow>;
    renderRow: (row: TRow) => ReactNode;
  }): ReactElement {
  const strings = useLocalizedStrings(dataTableStrings);
  // The body renders again whenever the `DataTable.Root` around it lays the table out anew, as the
  // header does. The empty and loading rows then span the columns the header shows, and the app's
  // `children` renders each row again, also a row not built on `DataTable.Row`.
  useContext(TableLayoutContext);
  const { rows } = table.getRowModel();
  const columnCount = visibleColumnCount(table);
  let content: ReactNode;
  if (rows.length > 0) {
    content = rows.map((row) => <Fragment key={row.id}>{renderRow(row)}</Fragment>);
  } else if (loading) {
    content = Array.from({ length: skeletonRowCount(pageSizeOf(table)) }, (_, index) => (
      <Table.Row key={index} data-slot="data-table-skeleton-row">
        {Array.from({ length: columnCount }, (_cell, column) => (
          <Table.Cell key={column}>
            <Skeleton className={skeleton()} />
          </Table.Cell>
        ))}
      </Table.Row>
    ));
  } else {
    content = (
      <Table.Row data-slot="data-table-empty-row">
        <Table.Cell colSpan={Math.max(1, columnCount)} className={emptyCell()}>
          <div className={emptyMessage()}>{empty ?? strings.format("noResults")}</div>
        </Table.Cell>
      </Table.Row>
    );
  }
  return (
    <Table.Body data-slot="data-table-body" {...props}>
      {content}
    </Table.Body>
  );
}

/** The package-private row over any cell renderer. The registered parts pass `table.AppCell`. */
export function RowCells<TCell extends CellSource>({
  row,
  renderCell,
  onPress,
  onClick,
  className,
  ...props
}: Omit<DataTableRowProps<TCell>, "table"> & { renderCell: (cell: TCell) => ReactNode }): ReactElement {
  // Each row renders again whenever the `DataTable.Root` around it shows other columns, also when
  // an app memoizes its rows, so a hidden or shown column leaves no cell under another column's
  // header. A width change renders no row.
  useContext(ColumnOrderContext);
  const cells = row.getVisibleCells?.() ?? row.getAllCells();
  return (
    <Table.Row
      data-slot="data-table-row"
      {...definedProps({ "data-state": row.getIsSelected?.() === true ? "selected" : undefined })}
      className={cn(rowClass({ pressable: onPress !== undefined }), className)}
      onClick={(event) => {
        onClick?.(event);
        if (
          onPress !== undefined &&
          !event.defaultPrevented &&
          pressesRegion(event.target, event.currentTarget)
        ) {
          onPress(event);
        }
      }}
      {...props}>
      {cells.map((cell) => (
        <Table.Cell key={cell.id}>{renderCell(cell)}</Table.Cell>
      ))}
    </Table.Row>
  );
}

/**
 * The package-private whole table over any header and row renderer. `DataTable.Content` passes
 * `table.FlexRender` and `DataTable.Row`, and the registered `table.Content` passes `table.AppHeader`
 * and `table.Row`. While `loading` the table carries `aria-busy`.
 */
export function ContentTable<TGroup extends HeaderGroupSource, TRow extends { readonly id: string }>({
  table,
  loading,
  empty,
  renderHeader,
  renderRow,
  ...props
}: Omit<TableRootProps, "children"> &
  BodyState &
  Pick<DataTableRootProps<TGroup>, "columnWeights"> & {
    table: HeaderGroupsSource<TGroup> & SizingStateSource & RowsSource<TRow>;
    renderHeader: (header: HeaderOf<TGroup>) => ReactNode;
    renderRow: (row: TRow) => ReactNode;
  }): ReactElement {
  return (
    <DataTableRoot table={table} {...definedProps({ "aria-busy": loading === true || undefined })} {...props}>
      <HeaderRows table={table} renderHeader={renderHeader} />
      <BodyRows table={table} loading={loading} empty={empty} renderRow={renderRow} />
    </DataTableRoot>
  );
}

/** The table-level layout class of a sized table. */
function layoutClass(layout: TableLayout | undefined): string | undefined {
  return layout === undefined ? undefined : sizedTable({ layout: layout._tag });
}

/**
 * A weighted table's minimum width, which its container takes, and the bounds the table reads, both
 * always set so a nested table inherits neither. Any other table has none.
 */
function weightedBounds(
  layout: TableLayout | undefined
): { readonly minWidth: RemLength; readonly style: CSSProperties } | undefined {
  if (layout?._tag !== "weighted") {
    return undefined;
  }
  const minWidth = pxToRem(layout.minWidth);
  return {
    minWidth,
    style: {
      "--_data-table-min-width": minWidth,
      "--_data-table-max-width": layout.maxWidth === undefined ? "none" : pxToRem(layout.maxWidth),
    },
  };
}

/** Props for `DataTable.Root`. */
export type DataTableRootProps<TGroup extends HeaderGroupSource> = TableRootProps & {
  /**
   * The table whose columns the root lays out, typically from `useTable`. With
   * `columnSizingFeature` the root lays the table out from its column widths for the
   * `DataTable.Header` and `DataTable.ResizeHandle` inside it. Without a weighted column the table
   * is exactly as wide as its columns, so a resize drag changes only the dragged column. A table
   * wider than its container scrolls sideways. A column's `size`, `minSize`, `maxSize` and
   * `columnSizing` entry are px at a 16px root font size, and the table renders them in rem, so the
   * columns grow with the root font size: at a 32px root a `size` of 96 renders 192px wide.
   */
  table: HeaderGroupsSource<TGroup> & SizingStateSource;
  /**
   * The weight of each column in proportional units, by column id, such as
   * `{ subject: 12, channel: 3 }` for CSS `12fr` and `3fr`. It needs `columnSizingFeature`. The
   * visible columns with a weight and no `columnSizing` entry share the width the px columns leave
   * by weight, each within its own `minSize` and `maxSize`. The table holds a column that its share
   * would take past a bound at that bound, and divides the width left among the other weighted
   * columns by weight. A resizable weighted column uses the greater of `minSize` and 32px, and a
   * `maxSize` below that lower bound wins, as TanStack reads a width. The table is never narrower
   * than its px columns and the weighted columns' lower bounds together, and a narrower container
   * scrolls sideways. A parent that sizes to its content, such as an auto-width `inline-block`,
   * takes that minimum as the table's preferred width. The table fills its container up to its px
   * columns and the weighted maximums together, so when every weighted column has a `maxSize`, a
   * wider container leaves space after the table. The weighted widths divide the width of the
   * table's scrolling box, so a `border`, a `border-spacing` or a `width` on the table may make it
   * overflow that box. Put borders and spacing on the parent or a wrapper, and size the parent
   * instead. The table ignores a weight that is not a positive finite number. A `columnSizing`
   * entry is in px at a 16px root font size and wins over a weight. The first resize that changes a
   * width saves the widths of all visible columns in px at that root, each within its bounds. A
   * double-click or Enter on the column's `DataTable.ResizeHandle` drops its entry and gives it back
   * its weight. To restore saved widths that mix px and `fr`, pass the `fr` columns here and leave
   * them out of `columnSizing`.
   */
  columnWeights?: ColumnWeights;
};

/**
 * A Fuse `Table.Root` laid out for a table's column widths, the root for `DataTable.Header` and
 * `DataTable.Body`. A table with `columnSizingFeature` gets `table-layout: fixed`. Without a weighted
 * column its width is 0, so it is exactly as wide as its columns. With one it fills its container, up
 * to its px columns and the weighted maximums together.
 *
 * @template TGroup - The header group type of the table's `getHeaderGroups()`.
 */
export function DataTableRoot<TGroup extends HeaderGroupSource>({
  table,
  columnWeights,
  className,
  style,
  ...props
}: DataTableRootProps<TGroup>): ReactElement {
  const { store } = table;
  const subscribe = useCallback(
    (listener: () => void) => {
      const subscription = store?.subscribe(listener);
      return () => {
        subscription?.unsubscribe();
      };
    },
    [store]
  );
  // The root, its header and its body render again when a state change moves the layout, such as a
  // commit of widths or a hidden column, also when the app's `useTable` selector leaves that state
  // out. Any other change, such as a row selection, keeps the cached layout and renders nothing.
  const [layoutOf] = useState(createLayoutCache);
  const snapshot = () => layoutOf(table, columnWeights);
  const layout = useSyncExternalStore(subscribe, snapshot, snapshot);
  const identity = tableIdentity(table);
  const value = useMemo(() => rootLayout(identity, layout), [identity, layout]);
  const columnOrder =
    layout === undefined ? undefined : JSON.stringify(layout.tracks.map((track) => track.id));
  const bounds = weightedBounds(layout);
  return (
    <TableLayoutContext.Provider value={value}>
      <ColumnOrderContext.Provider value={columnOrder}>
        <WeightedTableMinWidthContext.Provider value={bounds?.minWidth}>
          <Table.Root
            className={cn(layoutClass(layout), className)}
            {...definedProps({
              style: style === undefined ? bounds?.style : { ...bounds?.style, ...style },
            })}
            {...props}
          />
        </WeightedTableMinWidthContext.Provider>
      </ColumnOrderContext.Provider>
    </TableLayoutContext.Provider>
  );
}

/** Props for `DataTable.Header`. */
export type DataTableHeaderProps<TGroup extends HeaderGroupSource> = ComponentProps<"thead"> & {
  /**
   * The table whose header groups render, typically from `useTable`. With `columnSizingFeature`
   * the header renders a `<colgroup>` of the column widths before the `<thead>`. Render it inside a
   * `DataTable.Root` for the same table, as `DataTable.Content` does, which sizes the table for its
   * columns and passes its `columnWeights` to the header. The `<colgroup>` also makes the cells of
   * any `<tbody>` after it, such as `DataTable.Body`'s, clip content wider than their column with an
   * ellipsis.
   */
  table: HeaderGroupsSource<TGroup> & SizingStateSource & HeaderRenderSource<HeaderOf<TGroup>>;
};

/**
 * Every header group of a table as `<thead>` rows. Each `<th>` takes the header's `colSpan`,
 * renders nothing for a placeholder, and carries `aria-sort` only when its column can sort. The
 * value is `ascending`, `descending` or `none`. A sized table's header cells position
 * `DataTable.ResizeHandle`.
 *
 * @template TGroup - The header group type of the table's `getHeaderGroups()`.
 */
export function DataTableHeader<TGroup extends HeaderGroupSource>({
  table,
  ...props
}: DataTableHeaderProps<TGroup>): ReactElement {
  return (
    <HeaderRows table={table} renderHeader={(header) => <table.FlexRender header={header} />} {...props} />
  );
}

/** Props for `DataTable.Body`. */
export type DataTableBodyProps<TRow extends RowSource<TCell>, TCell extends CellSource = CellOf<TRow>> = Omit<
  ComponentProps<"tbody">,
  "children"
> &
  BodyState & {
    /** The table whose current row model renders, typically from `useTable`. */
    table: RowsSource<TRow> & CellRenderSource<TCell>;
    /** Takes over row rendering, for example to render `DataTable.Row` with `onPress`. */
    children?: (row: TRow) => ReactNode;
  };

/**
 * The rows of a table's current row model. With no rows it renders skeleton rows while `loading`,
 * as many as the page size and at most ten. Otherwise it renders one row whose cell spans the
 * visible leaf columns and shows `empty`.
 */
export function DataTableBody<TRow extends RowSource<TCell>, TCell extends CellSource = CellOf<TRow>>({
  table,
  children,
  ...props
}: DataTableBodyProps<TRow, TCell>): ReactElement {
  return (
    <BodyRows
      table={table}
      renderRow={children ?? ((row) => <DataTableRow table={table} row={row} />)}
      {...props}
    />
  );
}

/** Props for `DataTable.Content`. */
export type DataTableContentProps<
  TGroup extends HeaderGroupSource,
  TRow extends RowSource<TCell>,
  TCell extends CellSource = CellOf<TRow>,
> = Omit<DataTableRootProps<TGroup>, "children" | "table"> &
  BodyState & {
    /**
     * The table to render, typically from `useTable`. With `columnSizingFeature` each column is
     * as wide as its `size` in px at a 16px root font size unless `columnWeights` weights it, and a
     * cell clips content wider than its column. The widths grow with the root font size. A table
     * wider than its container scrolls sideways.
     */
    table: HeaderGroupsSource<TGroup> &
      SizingStateSource &
      HeaderRenderSource<HeaderOf<TGroup>> &
      RowsSource<TRow> &
      CellRenderSource<TCell>;
    /** Takes over row rendering, for example to render `DataTable.Row` with `onPress`. */
    children?: (row: TRow) => ReactNode;
  };

/**
 * A whole table on Fuse `Table`, which is the shared content table with `table.FlexRender` headers
 * and `DataTable.Row` rows. While `loading` the table carries `aria-busy`. Pass `children` to render
 * each row.
 *
 * @template TGroup - The header group type of the table's `getHeaderGroups()`.
 * @template TRow - The row type of the table's row model.
 * @template TCell - The cell type a row's `getAllCells()` returns.
 */
export function DataTableContent<
  TGroup extends HeaderGroupSource,
  TRow extends RowSource<TCell>,
  TCell extends CellSource = CellOf<TRow>,
>({ table, loading = false, children, ...props }: DataTableContentProps<TGroup, TRow, TCell>): ReactElement {
  return (
    <ContentTable
      table={table}
      loading={loading}
      renderHeader={(header) => <table.FlexRender header={header} />}
      renderRow={children ?? ((row) => <DataTableRow table={table} row={row} />)}
      {...props}
    />
  );
}

/** Props for `DataTable.Row`. */
export type DataTableRowProps<TCell extends CellSource> = ComponentProps<"tr"> & {
  /** The table that renders the cell templates. */
  table: CellRenderSource<TCell>;
  /** The row to render. */
  row: RowSource<TCell>;
  /**
   * Called when the user presses the row. It makes the whole row clickable without changing its
   * role. The `<tr>` gets no `role="button"` and no `tabIndex`, so table navigation keeps working.
   * Clicks on a link, button, input, radio, slider, editable region or other interactive or
   * focusable element in the row do not press it, nor does the click that ends a text selection
   * reaching into the row, nor a click inside a portal the row renders, such as an open menu.
   * Keyboard users need the same action through a
   * focusable primary action in the row, such as a link in its first cell.
   */
  onPress?: (event: MouseEvent<HTMLTableRowElement>) => void;
};

/**
 * One table row with its visible cells. A selected row carries `data-state="selected"`.
 */
export function DataTableRow<TCell extends CellSource>({
  table,
  ...props
}: DataTableRowProps<TCell>): ReactElement {
  return <RowCells renderCell={(cell) => <table.FlexRender cell={cell} />} {...props} />;
}

DataTableRoot.displayName = "DataTable.Root";
DataTableContent.displayName = "DataTable.Content";
DataTableHeader.displayName = "DataTable.Header";
DataTableBody.displayName = "DataTable.Body";
DataTableRow.displayName = "DataTable.Row";
