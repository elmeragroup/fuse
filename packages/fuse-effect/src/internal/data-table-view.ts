/**
 * DataTable's view: the cell renderers, the built-in headers, the selection and actions columns, and
 * the parts one render draws from a snapshot. The entry re-exports the renderers and the columns,
 * and its `view` draws the parts inside the table's `LocaleReader`.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  cellValueOf,
  cellValueText,
  formatCurrencyCell,
  formatDateOnlyCell,
  formatDateTimeCell,
  formatNumberCell,
} from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import type {
  CellValue,
  DateFormatOptions,
  DateTimeFormatOptions,
  NumberFormatOptions,
} from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import {
  columnBoundsOf,
  DEFAULT_MAX_SIZE,
  hasResizeRange,
  resolveTableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type {
  ColumnWeights,
  TableLayout,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import { pageStatus } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type {
  ActionsColumnOptions,
  CellContext,
  CellRenderer,
  Column,
  ColumnView,
  ContentOptions,
  Definition,
  HeaderContext,
  HeaderRenderer,
  Parts,
  RowActionsOptions,
  RowView,
  SelectAllOptions,
  SelectColumnOptions,
  SelectRowOptions,
  ViewCellRenderer,
  ViewHeaderRenderer,
  ViewOptions,
} from "../data-table";
import { drawBody, drawHeader, drawRoot, drawRow, drawSortButton, plainText } from "./data-table-content";
import type { BodyOptions, ResolvedColumn, TableInput } from "./data-table-content";
import { drawColumnToggle, drawRowActions, drawSelectAll, drawSelectRow } from "./data-table-controls";
import { Event, Intent } from "./data-table-model";
import { RowMenuReader, RowMenuReport } from "./data-table-owner";
import type { DataTableOwner } from "./data-table-owner";
import { drawPager } from "./data-table-pager";
import { ResizeHandle } from "./data-table-resize";
import { boundedColumn } from "./data-table-resize-layout";
import type { Bounds as HandleBounds, Layout as HandleLayout } from "./data-table-resize-layout";
import type { TagBuilder } from "./styled";

const slots = dataTableVariants();

/**
 * A cell's value as its raw text, in React Fuse's `data-table-text` span.
 *
 * @param h - The view helper.
 * @param cell - The cell's parsed value.
 * @returns The span.
 */
const rawText = <M>(h: Html.H<M>, cell: CellValue): View.Input<M> =>
  h.span.attr("data-slot", "data-table-text").children(cellValueText(cell));

/**
 * A text cell: the value's text, in a `data-table-text` span.
 *
 * @returns The cell renderer.
 */
export const text =
  (): CellRenderer<unknown> =>
  (h, { value }) =>
    rawText(h, cellValueOf(value));

/**
 * A number cell: the value formatted for the view's locale, with tabular figures. A value that is
 * not a number shows its raw text. When it is the table cell's direct child in a `DataTable` row,
 * the cell's content ends on its column's end edge.
 *
 * @param options - Digits, grouping and notation, as React Fuse's `DataTable.Number` takes them.
 * @returns The cell renderer.
 */
export const number =
  (options: NumberFormatOptions = {}): CellRenderer<unknown> =>
  (h, { value, locale }) => {
    const cell = cellValueOf(value);
    return cell.kind === "number"
      ? h.span
          .attr("data-slot", "data-table-number")
          .class(slots.cellNumber())
          .children(formatNumberCell(locale, cell.value, options))
      : rawText(h, cell);
  };

/**
 * An amount in a currency, formatted for the view's locale, with tabular figures. A value that is
 * not a number shows its raw text. When it is the table cell's direct child in a `DataTable` row,
 * the cell's content ends on its column's end edge.
 *
 * @param currency - The ISO 4217 code, such as `"NOK"`.
 * @param options - Digits, grouping and currency display.
 * @returns The cell renderer.
 */
export const currency =
  (currency: string, options: NumberFormatOptions = {}): CellRenderer<unknown> =>
  (h, { value, locale }) => {
    const cell = cellValueOf(value);
    return cell.kind === "number"
      ? h.span
          .attr("data-slot", "data-table-currency")
          .class(slots.cellNumber())
          .children(formatCurrencyCell(locale, cell.value, currency, options))
      : rawText(h, cell);
  };

/**
 * A date, formatted for the view's locale in the `medium` style unless `dateStyle` says otherwise,
 * in its own `timeZone`, else the view's. A value that is not a `Date` shows its raw text.
 *
 * @param options - The date style and the time zone.
 * @returns The cell renderer.
 */
export const date =
  (options: DateFormatOptions = {}): CellRenderer<unknown> =>
  (h, { value, locale, timeZone }) => {
    const cell = cellValueOf(value);
    return cell.kind === "date"
      ? h.span
          .attr("data-slot", "data-table-date")
          .children(formatDateOnlyCell(locale, cell.value, options, timeZone))
      : rawText(h, cell);
  };

/**
 * A date and time, formatted for the view's locale in the `medium` and `short` styles unless the
 * options say otherwise, in its own `timeZone`, else the view's. A value that is not a `Date` shows
 * its raw text.
 *
 * @param options - The date and time styles and the time zone.
 * @returns The cell renderer.
 */
export const dateTime =
  (options: DateTimeFormatOptions = {}): CellRenderer<unknown> =>
  (h, { value, locale, timeZone }) => {
    const cell = cellValueOf(value);
    return cell.kind === "date"
      ? h.span
          .attr("data-slot", "data-table-date-time")
          .children(formatDateTimeCell(locale, cell.value, options, timeZone))
      : rawText(h, cell);
  };

/** A header that is the column's sort button, named and labeled by the column's name. */
export const sortHeader: HeaderRenderer = (_h, { sortButton }) => sortButton();

/** The selection column's header: the select-all checkbox. */
const selectAllHeader: HeaderRenderer = (_h, { selectAll }) => selectAll();

/**
 * The actions column's header: the dictionary's "Actions" in the view's locale, visually hidden, so
 * the header cell has a name without visible text.
 */
const actionsHeader: HeaderRenderer = (h, { locale }) =>
  h.span
    .attr("data-slot", "data-table-actions-header")
    .class("sr-only")
    .children(new LocalizedStringFormatter(locale, dataTableStrings).format("actions"));

/**
 * The selection column's header in a table whose selection holds one row, which has nothing to
 * select all of: the dictionary's "Selection" in the view's locale, visually hidden.
 */
const selectionHeader: HeaderRenderer = (h, { locale }) =>
  h.span
    .attr("data-slot", "data-table-selection-header")
    .class("sr-only")
    .children(new LocalizedStringFormatter(locale, dataTableStrings).format("selection"));

/** What a column's header draws, and the dictionary entry that names it. */
type NamedHeader = {
  readonly header?: HeaderRenderer | undefined;
  readonly headerName?: "selectAllOnPage" | "selection" | "actions" | undefined;
};

/**
 * A column's header in a table whose selection holds one row: `selectionHeader` in place of the
 * select-all, and its name in place of the select-all's, also under a header the consumer wrote over
 * or around it.
 */
const singleSelectionHeader = ({ header, headerName }: NamedHeader): NamedHeader => ({
  header: header === selectAllHeader ? selectionHeader : header,
  headerName: headerName === "selectAllOnPage" ? "selection" : headerName,
});

/**
 * The built-in headers, which name their own cell, so the column's name adds no `aria-label` or
 * hidden text to it. A header drawn over one of them, or one that wraps it, is the consumer's own,
 * and takes its name from the column.
 */
const SELF_NAMING_HEADERS: ReadonlySet<HeaderRenderer> = new Set([
  sortHeader,
  selectAllHeader,
  selectionHeader,
  actionsHeader,
]);

/** The selection column's width in a sized table, React Fuse's `SELECT_COLUMN_SIZE`. */
const SELECT_COLUMN_SIZE = 48;

/** The actions column's width in a sized table, React Fuse's `ACTIONS_COLUMN_SIZE`. */
const ACTIONS_COLUMN_SIZE = 76;

/** The definition's column weights, by column id, as core's resolver reads them. */
const weightsOf = <Row>(definition: Definition<Row>): ColumnWeights =>
  Object.fromEntries(
    definition.columns.flatMap((column) => (column.weight === undefined ? [] : [[column.id, column.weight]]))
  );

/**
 * The layout of a sized table's shown columns, in order, or `undefined` for a table without
 * `sizing` or with no column shown, which keeps the normal layout. Core's resolver reads each
 * column's width as TanStack's `getSize` reads it, and its bounds as the resize handle keeps them.
 */
const layoutOf = <Row>(
  definition: Definition<Row>,
  weights: ColumnWeights,
  columns: ReadonlyArray<ColumnView>,
  sizing: Readonly<Record<string, number>>
): TableLayout | undefined => {
  const shown = columns.filter((column) => column.visible);
  if (definition.sizing === undefined || shown.length === 0) return undefined;
  return resolveTableLayout(
    shown.map((column) => {
      const { min, max } = columnBoundsOf(boundedColumn(column));
      return {
        id: column.id,
        size: column.size,
        stored: Object.hasOwn(sizing, column.id),
        minSize: min,
        maxSize: max,
      };
    }),
    weights
  );
};

/**
 * A column's bounds as the resize handle takes them. TanStack reads a `maxSize` that is not finite,
 * such as `Infinity`, as its own maximum.
 */
const handleBounds = (column: ColumnView): HandleBounds => ({
  minSize: column.minSize,
  maxSize: Number.isFinite(column.maxSize) ? column.maxSize : DEFAULT_MAX_SIZE,
  canResize: column.canResize,
});

/**
 * A sized table's layout as the resize handle reads it, with each column's bounds. A pixel track
 * reweighs when its column has a positive finite weight, the one core's resolver gives a share once
 * the saved width goes.
 */
const handleLayout = (
  layout: TableLayout,
  weights: ColumnWeights,
  views: ReadonlyMap<string, ColumnView>
): HandleLayout => ({
  kind: layout._tag,
  tracks: layout.tracks.flatMap((track) => {
    const view = views.get(track.id);
    if (view === undefined) return [];
    const column = handleBounds(view);
    if (track._tag === "share") {
      return {
        _tag: "share",
        id: track.id,
        base: track.base,
        maxSize: track.maxSize,
        weight: track.weight,
        column,
      };
    }
    const weight = ownValue(weights, track.id);
    return {
      _tag: "pixels",
      id: track.id,
      px: track.px,
      reweighs: weight !== undefined && Number.isFinite(weight) && weight > 0,
      column,
    };
  }),
});

/** A record's own value for `key`, so a key such as `constructor` reads nothing an object inherits. */
const ownValue = <V>(record: { readonly [key: string]: V | undefined }, key: string): V | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined;

/**
 * The selection column, with id `select`: the select-all checkbox in its header, which covers only
 * the page shown, and each row's checkbox in its cells. In a table with `rowSelection.multi: false`
 * the header holds the dictionary's "Selection", visually hidden, and no checkbox. It does not sort,
 * and a column toggle does not list it. In a sized table it is 3rem wide, 48px at a 16px root font
 * size, and does not resize.
 *
 * @template Row - The table's row type.
 * @param options - The rows' checkbox names.
 * @returns The column.
 */
export const selectColumn = <Row>({ getRowLabel }: SelectColumnOptions<Row>) =>
  ({
    id: "select",
    name: "Select",
    accessor: () => undefined,
    sortable: false,
    hideable: false,
    size: SELECT_COLUMN_SIZE,
    resizable: false,
    header: selectAllHeader,
    headerName: "selectAllOnPage",
    cell: (_h, { row, selectRow }) => selectRow({ label: getRowLabel(row) }),
  }) satisfies Column<Row>;

/**
 * The row-actions column, with id `actions`: each row's actions menu, at the cell's end, and a
 * header whose name is the dictionary's "Actions", visually hidden. The header cell shrinks to the
 * trigger. It does not sort, and a column toggle does not list it. In a sized table it is 4.75rem
 * wide, 76px at a 16px root font size, and does not resize. A pick sends `RowActionChosen` through
 * the view's `onEvent`, and a press in the open menu does not press a pressable row.
 *
 * @template Row - The table's row type.
 * @param options - The row's name and the menu's items.
 * @returns The column.
 */
export const actionsColumn = <Row>({ getRowName, items }: ActionsColumnOptions<Row>) =>
  ({
    id: "actions",
    name: "Actions",
    accessor: () => undefined,
    sortable: false,
    hideable: false,
    size: ACTIONS_COLUMN_SIZE,
    resizable: false,
    header: actionsHeader,
    headerName: "actions",
    cell: (h, { row, rowActions }) =>
      h.div.class(slots.actionsCell()).children(rowActions({ rowName: getRowName(row), items })),
  }) satisfies Column<Row>;

/** What one render resolved: the strings, the locale, the time zone, and the reader's ids. */
export type Resolved = {
  readonly strings: LocalizedStringFormatter;
  readonly locale: SupportedLocale;
  readonly timeZone: string | undefined;
  /** An id unique to the table's place in the view, the same on every render. */
  readonly id: (name: string) => string;
  /** The table's owner's parts. */
  readonly owner: Component.Headless.Parts<typeof DataTableOwner>;
};

/** The parts for one render, in the resolved locale and time zone. */
export const drawParts = <Row, Msg, Id extends string, RH, RC>(
  h: Html.H<Msg>,
  options: ViewOptions<Row, Msg, Id, RH, RC>,
  { strings, locale, timeZone, id, owner }: Resolved
): Parts<Row, Msg, RH, RC> => {
  const { definition, snapshot, toMsg, onEvent } = options;
  const { state } = snapshot;
  const views = new Map(snapshot.columns.map((column) => [column.id, column]));
  const sortToggled = (columnId: string, multi: boolean) => toMsg(Intent.SortToggled({ columnId, multi }));
  const selectAll = ({ label, key = "selectAll" }: SelectAllOptions = {}) =>
    drawSelectAll(h, {
      key,
      pageSelection: snapshot.pageSelection,
      label: label ?? strings.format("selectAllOnPage"),
      toggled: (selected) => toMsg(Intent.PageRowsToggled({ selected })),
    });
  const selectRow = (row: RowView<Row>, { label, disabled }: SelectRowOptions) =>
    drawSelectRow(h, {
      row,
      label,
      disabled: disabled === true,
      toggled: (selected) => toMsg(Intent.RowToggled({ rowId: row.id, selected })),
    });
  const rowActions = (row: RowView<Row>, actions: RowActionsOptions<Row>) =>
    RowMenuReader(h, {
      key: `row-actions:${row.id}`,
      props: { report: RowMenuReport.Drawn({ rowId: row.id }) },
      view: () =>
        drawRowActions(h, {
          row,
          label: actions.label ?? strings.format("actionsFor", { name: actions.rowName }),
          items: actions.items,
          open: state.rowActionsOpen === row.id,
          triggerId: id(`row-actions:${row.id}`),
          openChanged: (open) =>
            toMsg(Intent.OverlayOpenChanged({ overlay: { kind: "rowActions", rowId: row.id }, open })),
          chosen: (actionId) => onEvent?.(Event.RowActionChosen({ rowId: row.id, actionId })),
        }),
    });
  const headerContext = (column: ColumnView): HeaderContext<Msg> => ({
    column,
    locale,
    sortButton: (label) => drawSortButton(h, column, label, sortToggled),
    selectAll,
  });
  const cellContext = (column: ColumnView, row: RowView<Row>): CellContext<Row, Msg> => ({
    row: row.original,
    rowId: row.id,
    columnId: column.id,
    value: row.values.get(column.id),
    locale,
    timeZone,
    selected: row.selected,
    selectRow: (select) => selectRow(row, select),
    rowActions: (actions) => rowActions(row, actions),
  });
  const weights = weightsOf(definition);
  const layout = layoutOf(definition, weights, snapshot.columns, state.columnSizing);
  const tracks = new Map(layout?.tracks.map((track) => [track.id, track]));
  const resizeLayout = layout === undefined ? undefined : handleLayout(layout, weights, views);
  /**
   * A shown column's resize handle in a sized table, named after the header's name. A column that
   * may not resize, or whose bounds leave it one width, has none.
   */
  const handleOf = (column: ColumnView, name: string) => {
    const track = tracks.get(column.id);
    if (track === undefined || resizeLayout === undefined || !column.canResize) return undefined;
    if (!hasResizeRange(boundedColumn(column), track._tag)) return undefined;
    return ResizeHandle(h, {
      key: `resize:${column.id}`,
      props: {
        columnId: column.id,
        label: strings.format("resizeColumn", { name }),
        locale,
        size: column.size,
        ...handleBounds(column),
        weighted: track._tag === "share",
        layout: resizeLayout,
        sizing: state.columnSizing,
      },
      onEmit: {
        Committed: ({ sizing, saved }) =>
          toMsg(Intent.ColumnSizingCommitted(saved === null ? { sizing } : { sizing, saved })),
        Reset: () => toMsg(Intent.ColumnSizeReset({ columnId: column.id })),
      },
      view: (handle) => handle.root(h.div),
    });
  };
  const cells: Partial<Record<string, ViewCellRenderer<Row, Msg, RC>>> = options.cells ?? {};
  const headers: Partial<Record<string, ViewHeaderRenderer<Msg, RH>>> = options.headers ?? {};
  const selectsOneRow = definition.rowSelection?.multi === false;
  const columns: ReadonlyArray<ResolvedColumn<Row, Msg, RH, RC>> = definition.columns.flatMap((defined) => {
    const column = views.get(defined.id);
    if (column?.visible !== true) return [];
    const ownHeader = ownValue(headers, defined.id);
    const ownCell = ownValue(cells, defined.id);
    const { cell } = defined;
    const { header, headerName } = selectsOneRow ? singleSelectionHeader(defined) : defined;
    const name = headerName === undefined ? column.name : strings.format(headerName);
    return [
      {
        view: column,
        naming:
          ownHeader !== undefined
            ? "own"
            : header === undefined
              ? "name"
              : SELF_NAMING_HEADERS.has(header)
                ? "builtin"
                : "own",
        name,
        header: () =>
          ownHeader !== undefined
            ? ownHeader(h, headerContext(column))
            : header === undefined
              ? name
              : header(h, headerContext(column)),
        handle: handleOf(column, name),
        cell: (row) =>
          ownCell !== undefined
            ? ownCell(h, cellContext(column, row))
            : cell === undefined
              ? plainText(row.values.get(column.id))
              : cell(h, cellContext(column, row)),
      },
    ];
  });
  const input: TableInput<Row, Msg, RH, RC> = {
    columns,
    layout,
    rows: snapshot.rows,
    pageSize: snapshot.pageStatus === undefined ? undefined : state.pagination.pageSize,
    noResults: strings.format("noResults"),
    refetching: snapshot.refetch !== undefined,
    presses: onEvent !== undefined,
    owner,
  };
  const content = <R = never>(
    contentOptions: ContentOptions<Row, Msg, R> = {}
  ): TagBuilder<Msg, R | RH | RC, "table"> => {
    const { element, label, loading, empty, row } = contentOptions;
    return drawRoot(h, input, { element, label, loading }).children(
      drawHeader<Row, Msg, never, RH, RC>(h, input, undefined),
      drawBody<Row, Msg, R, RH, RC>(h, input, { loading, empty, row })
    );
  };
  const body = <R = never>(bodyOptions: BodyOptions<Row, Msg, R> = {}): TagBuilder<Msg, R | RC, "tbody"> =>
    drawBody(h, input, bodyOptions);
  return {
    content,
    root: (rootOptions = {}) => drawRoot(h, input, rootOptions),
    header: (headerOptions = {}) => drawHeader(h, input, headerOptions.element),
    body,
    row: (row, rowOptions = {}) => drawRow(h, input, row, rowOptions),
    sortButton: ({ columnId, label }) => {
      const column = views.get(columnId);
      return column === undefined ? label : drawSortButton(h, column, label, sortToggled);
    },
    selectAll,
    selectRow,
    rowActions,
    columnToggle: (toggleOptions = {}) =>
      drawColumnToggle(
        h,
        {
          columns: snapshot.columns,
          columnToggleOpen: state.columnToggleOpen,
          strings,
          triggerId: (key) => id(`column-toggle:${key}`),
          openChanged: (toggle, open) =>
            toMsg(Intent.OverlayOpenChanged({ overlay: { kind: "columnToggle", toggle }, open })),
          toggled: (columnId, visible) => toMsg(Intent.VisibilityToggled({ columnId, visible })),
        },
        toggleOptions
      ),
    pagination: (paginationOptions = {}) =>
      drawPager(
        h,
        {
          page: {
            status: snapshot.pageStatus ?? pageStatus(0, { kind: "known", pageCount: 1 }),
            refetch: snapshot.refetch,
          },
          pageSize: state.pagination.pageSize,
          pageSizeOpen: state.pageSizeOpen,
          locale,
          strings,
          moved: (to) => toMsg(Intent.PageMoved({ to })),
          pageSizeChanged: (size) => toMsg(Intent.PageSizeChanged({ size })),
          pageSizeOpenChanged: (pager, open) =>
            toMsg(Intent.OverlayOpenChanged({ overlay: { kind: "pageSize", pager }, open })),
        },
        paginationOptions
      ),
  };
};
