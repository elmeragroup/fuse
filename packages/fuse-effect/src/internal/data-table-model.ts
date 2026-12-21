/**
 * DataTable's model: the State Schema, the intents and events, and `derive` and `update`, which read
 * and change the table through the private engine. The entry re-exports each of them.
 */
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import { ownEntry } from "@elmeragroup/fuse-core/components/data-table/column-resize";
import {
  DEFAULT_MAX_SIZE,
  TANSTACK_MIN_SIZE,
} from "@elmeragroup/fuse-core/components/data-table/data-table-layout";
import type { PaginationTotal } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";

import type { ColumnView, Definition, Snapshot, Source } from "../data-table";
import { engineFilterOf, facetsOf, filterOnlyColumns, readKey } from "./data-table-columns";
import { apply, derive as deriveEngine, filteredRowCount } from "./data-table-engine";
import type { EngineChange, EngineColumn, EngineFilter, EngineInput, EngineState } from "./data-table-engine";
import { isPageIndex, isPageSize, moveTarget, PageSize, shownPage, shownPageIndex } from "./data-table-pages";
import { withDecodingDefault } from "./decoding-default";
import { fieldOf } from "./filter-fields";
import type { Fields } from "./filter-fields";

/** The page size a table starts with when `makeState` names none, TanStack's own. */
const DEFAULT_PAGE_SIZE = 10;

/** One sorted column. The first in the list sorts first. */
export const Sort = Schema.Struct({ id: Schema.String, desc: Schema.Boolean });

/**
 * The page on screen, a zero-based whole number, and how many rows a page holds, a whole number
 * above zero.
 */
export const Pagination = Schema.Struct({ pageIndex: Schema.Natural, pageSize: PageSize });

/** The selected rows' ids, each `true`, as TanStack's `RowSelectionState`. */
const RowSelection = Schema.Record(Schema.String, Schema.Literal(true));

/** Each column's visibility, by column id. */
const Visibility = Schema.Record(Schema.String, Schema.Boolean);

/**
 * Column widths in px at a 16px root font size, by column id, as TanStack's `ColumnSizingState`. A
 * width keeps its fraction, as a weighted table's first resize saves its columns' rendered widths at
 * that root, to a 64th of a px.
 */
export const ColumnSizing = Schema.Record(Schema.String, Schema.Finite);

/**
 * The saved widths a resize measured against, by column id, `null` for a column with none. A
 * commit that carries them saves nothing when the State's widths differ.
 */
export const SavedSizing = Schema.Record(Schema.String, Schema.NullOr(Schema.Finite));

/**
 * The table's state in the consumer's model. Make the first one with `makeState`.
 *
 * - `sorting` and `pagination`.
 * - `pageSizeOpen`: the `key` of the pager whose rows-per-page list is open, or `null`.
 * - `rowSelection`: the selected rows' ids, each `true`, as TanStack's `RowSelectionState`.
 * - `columnVisibility`: each column's visibility by column id. A column the map leaves out shows.
 * - `columnToggleOpen`: the `key` of the column toggle whose menu is open, or `null`.
 * - `rowActionsOpen`: the id of the row whose actions menu is open, or `null`.
 * - `columnSizing`: each saved column width in px at a 16px root font size by column id. A column
 *   the map leaves out takes its `size`, or its share of the width when it has a `weight`.
 *
 * The fields after `pageSizeOpen` are optional keys that decode to their default, so a model saved
 * before they existed still decodes. A later release adds its fields the same way.
 */
export const State = Schema.Struct({
  sorting: Schema.Array(Sort),
  pagination: Pagination,
  pageSizeOpen: Schema.NullOr(Schema.String),
  rowSelection: withDecodingDefault(RowSelection, {}),
  columnVisibility: withDecodingDefault(Visibility, {}),
  columnToggleOpen: withDecodingDefault(Schema.NullOr(Schema.String), null),
  rowActionsOpen: withDecodingDefault(Schema.NullOr(Schema.String), null),
  columnSizing: withDecodingDefault(ColumnSizing, {}),
});

/** The table's state. */
export type State = typeof State.Type;

/**
 * The table's first state.
 *
 * @param options - The sorting and the page size the table starts with: none, and 10, when left out.
 * A page size that is not a whole number above zero counts as left out.
 * @returns The state, on the first page with no row selected, every column shown at its default
 * width and every menu closed.
 */
export const makeState = (
  options: {
    readonly sorting?: ReadonlyArray<typeof Sort.Type> | undefined;
    readonly pageSize?: number | undefined;
  } = {}
): State => ({
  sorting: [...(options.sorting ?? [])],
  pagination: {
    pageIndex: 0,
    pageSize:
      options.pageSize !== undefined && isPageSize(options.pageSize) ? options.pageSize : DEFAULT_PAGE_SIZE,
  },
  pageSizeOpen: null,
  rowSelection: {},
  columnVisibility: {},
  columnToggleOpen: null,
  rowActionsOpen: null,
  columnSizing: {},
});

/**
 * An overlay of the table's that an `OverlayOpenChanged` names: a pager's rows-per-page list, a
 * column toggle's menu, or a row's actions menu.
 */
export const Overlay = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("pageSize"), pager: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("columnToggle"), toggle: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("rowActions"), rowId: Schema.String }),
]);

/** A page move: to the first, previous, next or last page. */
export const PageMove = Schema.Literals(["first", "previous", "next", "last"]);

/**
 * What the table's parts send through `toMsg`, and what `update` applies.
 *
 * - `SortToggled`: a press on a column's sort button, `multi` with Shift held, which adds the
 *   column to the sort instead of replacing it.
 * - `PageMoved`: a press on a page button.
 * - `PageSizeChanged`: a rows-per-page pick.
 * - `RowToggled`: a press on a row's checkbox, with the row's next state.
 * - `PageRowsToggled`: a press on the select-all checkbox, which selects or deselects the rows on
 *   the page shown.
 * - `VisibilityToggled`: a pick in a column toggle, with the column's next visibility.
 * - `OverlayOpenChanged`: a pager's rows-per-page list, a column toggle's menu or a row's actions
 *   menu opens or closes.
 * - `ColumnSizingCommitted`: a resize handle's release or key, with the widths in px to save by
 *   column id. On a weighted table the first resize saves every shown column's width, and a drag
 *   adds `saved`, the saved widths at its press: `update` saves nothing when one of them has
 *   changed since, as when the app saved a width of its own during the drag.
 * - `ColumnSizeReset`: Enter or a double-click on a resize handle, which drops the column's saved
 *   width, so it takes its `size` or its weight again.
 * - `FiltersApplied`: the consumer's own, after a filter's `update` reports `applied`.
 */
export const Intent = UiSchema.TaggedEnum({
  SortToggled: { columnId: Schema.String, multi: Schema.Boolean },
  PageMoved: { to: PageMove },
  PageSizeChanged: { size: PageSize },
  RowToggled: { rowId: Schema.String, selected: Schema.Boolean },
  PageRowsToggled: { selected: Schema.Boolean },
  VisibilityToggled: { columnId: Schema.String, visible: Schema.Boolean },
  OverlayOpenChanged: { overlay: Overlay, open: Schema.Boolean },
  ColumnSizingCommitted: { sizing: ColumnSizing, saved: Schema.optionalKey(SavedSizing) },
  ColumnSizeReset: { columnId: Schema.String },
  FiltersApplied: {},
});

/** One of the table's intents. */
export type Intent = typeof Intent.Type;

/**
 * What the table's parts report through the view's `onEvent`, for the consumer to handle. `update`
 * takes none of them, because they change nothing in the table's state.
 *
 * - `RowPressed`: a press on a pressable row, outside its links, buttons and other controls.
 * - `RowActionChosen`: a pick in a row's actions menu, with the action's `id`.
 */
export const Event = UiSchema.TaggedEnum({
  RowPressed: { rowId: Schema.String },
  RowActionChosen: { rowId: Schema.String, actionId: Schema.String },
});

/** One of the table's events. */
export type Event = typeof Event.Type;

/** How a field of a column's id filters that column, read as the column reads its rows. */
const filterOf = <Row>(
  fields: Fields<Row> | undefined,
  id: string,
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a column's value is untyped, as TanStack reads it
  read: (row: Row) => unknown
): EngineFilter<Row> | undefined => {
  const field = fields === undefined ? undefined : fieldOf(fields, id);
  return field === undefined ? undefined : engineFilterOf(field, read);
};

/** The engine's input for a definition, a source and a state. */
const engineInput = <Row>(
  definition: Definition<Row>,
  source: Source<Row>,
  state: State
): EngineInput<Row> => {
  const fields = source.filter?.fields;
  const columns: ReadonlyArray<EngineColumn<Row>> = definition.columns.map((column) => ({
    id: column.id,
    read: column.accessor ?? readKey(column.id),
    sortable: column.sortable ?? true,
    hideable: column.hideable ?? true,
    size: column.size,
    minSize: column.minSize,
    maxSize: column.maxSize,
    resizable: column.resizable,
    filter: filterOf(fields, column.id, column.accessor ?? readKey(column.id)),
  }));
  const engineState: EngineState = {
    sorting: state.sorting,
    pagination: state.pagination,
    columnFilters:
      source.filter === undefined ? [] : parseColumnFilters(source.filter.filters, source.filter.fields),
    rowSelection: state.rowSelection,
    columnVisibility: state.columnVisibility,
    columnSizing: state.columnSizing,
  };
  return {
    getRowId: definition.getRowId,
    columns,
    filterColumns:
      fields === undefined ? [] : filterOnlyColumns(fields, new Set(columns.map((column) => column.id))),
    sorting:
      definition.sorting === undefined
        ? undefined
        : {
            manual: definition.sorting.manual ?? false,
            removal: definition.sorting.removal ?? true,
            multi: definition.sorting.multi ?? true,
            maxMultiSortColCount: definition.sorting.maxMultiSortColCount,
          },
    selection: {
      canSelect: definition.rowSelection?.canSelect,
      multi: definition.rowSelection?.multi ?? true,
    },
    paging:
      definition.pagination === undefined
        ? "none"
        : definition.pagination.manual === true
          ? "manual"
          : "client",
    resizing: definition.sizing === undefined ? false : (definition.sizing.resizing ?? true),
    data: source.data,
    state: engineState,
  };
};

/**
 * The page total a table reads its page against. Under manual paging it is the server's, and a
 * server that names none has no page after this one. On the client it is the pages the rows the
 * filters keep fill, as TanStack counts them.
 */
const totalOf = <Row>(
  input: EngineInput<Row>,
  source: Source<Row>,
  rowCount: () => number
): PaginationTotal =>
  input.paging === "manual"
    ? (source.total ?? { kind: "unknown", hasMore: false })
    : { kind: "known", pageCount: Math.ceil(rowCount() / input.state.pagination.pageSize) };

/**
 * The page index a table shows for the count of rows the filters keep: the state's, held to the
 * last page of a known total. A table nobody pages shows every row at the state's index.
 */
const shownIndexAt =
  <Row>(input: EngineInput<Row>, source: Source<Row>) =>
  (rowCount: number): number => {
    const { pageIndex } = input.state.pagination;
    return input.paging === "none"
      ? pageIndex
      : shownPageIndex(
          pageIndex,
          totalOf(input, source, () => rowCount)
        );
  };

/** The state with its page index replaced. */
const atPage = (state: State, pageIndex: number): State =>
  pageIndex === state.pagination.pageIndex
    ? state
    : { ...state, pagination: { ...state.pagination, pageIndex } };

/**
 * Reads the table a definition, a source and a state describe.
 *
 * @template Row - The table's row type.
 * @param definition - The table's columns and features.
 * @param source - The rows and the server's facts.
 * @param state - The table's state.
 * @returns The snapshot the view draws.
 */
export const derive = <Row>(
  definition: Definition<Row>,
  source: Source<Row>,
  state: State
): Snapshot<Row> => {
  const input = engineInput(definition, source, state);
  const { pageIndex } = state.pagination;
  const read = deriveEngine(input, shownIndexAt(input, source));
  const defined = new Map(definition.columns.map((column) => [column.id, column]));
  const page =
    input.paging === "none"
      ? undefined
      : shownPage(
          pageIndex,
          totalOf(input, source, () => read.rowCount),
          input.paging
        );
  // Rows a server sent for a page past its own total are not the page shown.
  const rows = page?.refetch === undefined ? read.rows : [];
  const shown = atPage(state, read.pageIndex);
  // A row's actions menu shows only while its row is on the page.
  const lost =
    shown.rowActionsOpen === null || rows.some((row) => row.id === shown.rowActionsOpen)
      ? undefined
      : shown.rowActionsOpen;
  const columns = read.columns.flatMap((column): ReadonlyArray<ColumnView> => {
    const own = defined.get(column.id);
    return own === undefined
      ? []
      : [
          {
            ...column,
            name: own.name,
            minSize: own.minSize ?? TANSTACK_MIN_SIZE,
            maxSize: own.maxSize ?? DEFAULT_MAX_SIZE,
          },
        ];
  });
  return {
    state: lost === undefined ? shown : { ...shown, rowActionsOpen: null },
    lostRowActions: lost,
    columns,
    rows,
    rowCount: read.rowCount,
    pageSelection: page?.refetch === undefined ? read.pageSelection : "none",
    selectedRowIds: read.selectedRowIds,
    pageStatus: page?.status,
    refetch: page?.refetch,
    facets: source.filter === undefined ? {} : facetsOf(read.facets, source.filter.fields),
  };
};

/** The state with the slices a mutator replaced, the same state when it replaced neither. */
const changed = (state: State, change: EngineChange): State =>
  change.rowSelection === state.rowSelection && change.columnVisibility === state.columnVisibility
    ? state
    : { ...state, rowSelection: change.rowSelection, columnVisibility: change.columnVisibility };

/**
 * Applies one intent to the table's state.
 *
 * @template Row - The table's row type.
 * @param definition - The table's columns and features.
 * @param source - The rows and the server's facts, the same `derive` read.
 * @param state - The table's state.
 * @param intent - What the user, or the consumer, did.
 * @returns The next state.
 */
export const update = <Row>(
  definition: Definition<Row>,
  source: Source<Row>,
  state: State,
  intent: Intent
): State => {
  switch (intent._tag) {
    case "OverlayOpenChanged":
      return opened(state, intent.overlay, intent.open);
    case "ColumnSizingCommitted":
      return definition.sizing === undefined ? state : committed(definition, state, intent);
    case "ColumnSizeReset":
      return definition.sizing === undefined ? state : withoutWidth(state, intent.columnId);
    case "FiltersApplied":
      return definition.pagination?.manual === true ? state : atPage(state, 0);
    case "RowToggled": {
      // TanStack looks up the row again through the sorted model. Only the core
      // row and its eligibility matter here. Page selection needs the full model.
      const input = engineInput(definition, { data: source.data }, { ...state, sorting: [] });
      return changed(
        state,
        apply(input, { _tag: "toggleRow", rowId: intent.rowId, selected: intent.selected })
      );
    }
  }
  const input = engineInput(definition, source, state);
  const { pageIndex } = state.pagination;
  switch (intent._tag) {
    case "SortToggled": {
      const column = definition.columns.find((candidate) => candidate.id === intent.columnId);
      if (input.sorting === undefined || column === undefined || column.sortable === false) return state;
      const { sorting, pagination } = apply(input, {
        _tag: "toggleSort",
        columnId: intent.columnId,
        multi: intent.multi,
      });
      const next = { ...state, sorting: [...sorting], pagination };
      return input.paging === "manual" ? next : atPage(next, 0);
    }
    case "PageMoved": {
      if (input.paging === "none") return state;
      const total = totalOf(input, source, () => filteredRowCount(input));
      const target = moveTarget(shownPage(pageIndex, total, input.paging), intent.to);
      return target === undefined ? state : atPage(state, target);
    }
    case "PageSizeChanged": {
      if (input.paging === "none" || !isPageSize(intent.size)) return state;
      // The pick keeps the top row of the page the table shows.
      const { pagination } = apply(input, {
        _tag: "setPageSize",
        size: intent.size,
        pageIndexAt: (rowCount) => shownPageIndex(pageIndex, totalOf(input, source, rowCount)),
      });
      // A top row past the largest safe page index has no page to land on.
      return isPageIndex(pagination.pageIndex) ? { ...state, pagination } : state;
    }
    case "PageRowsToggled": {
      // A server-paged table that asks for its last page shows no rows to select.
      if (
        input.paging === "manual" &&
        shownPage(
          pageIndex,
          totalOf(input, source, () => 0),
          "manual"
        ).refetch !== undefined
      )
        return state;
      return changed(
        state,
        apply(input, {
          _tag: "togglePageRows",
          selected: intent.selected,
          pageIndexAt: shownIndexAt(input, source),
        })
      );
    }
    case "VisibilityToggled":
      return changed(
        state,
        apply(input, { _tag: "toggleVisibility", columnId: intent.columnId, visible: intent.visible })
      );
  }
};

/**
 * The state with the widths a resize saves merged over the saved ones, as React Fuse's handle
 * writes `{ ...old, ...widths }`. A width for a column the definition does not hold is left out,
 * and a commit that changes no width keeps the state. So does a commit whose `saved` widths differ
 * from the State's, as React Fuse's drag keeps `old` when a saved entry changed since its press.
 */
const committed = <Row>(
  definition: Definition<Row>,
  state: State,
  { sizing, saved }: { readonly sizing: State["columnSizing"]; readonly saved?: typeof SavedSizing.Type }
): State => {
  if (
    saved !== undefined &&
    Object.entries(saved).some(([id, entry]) => ownEntry(state.columnSizing, id) !== (entry ?? undefined))
  )
    return state;
  const ids = new Set(definition.columns.map((column) => column.id));
  const entries = Object.entries(sizing).filter(([id]) => ids.has(id));
  const same = entries.every(
    ([id, size]) => Object.hasOwn(state.columnSizing, id) && state.columnSizing[id] === size
  );
  return same ? state : { ...state, columnSizing: { ...state.columnSizing, ...Object.fromEntries(entries) } };
};

/**
 * The state without the column's saved width, so it takes its `size` or its weight again, as
 * TanStack's `resetSize` drops the entry. A column with no saved width keeps the state.
 */
const withoutWidth = (state: State, columnId: string): State => {
  if (!Object.hasOwn(state.columnSizing, columnId)) return state;
  const columnSizing = Object.fromEntries(
    Object.entries(state.columnSizing).filter(([id]) => id !== columnId)
  );
  return { ...state, columnSizing };
};

/** The open key of one overlay slice: `key` while it opens, and `null` when that one closes. */
const openKey = (current: string | null, key: string, open: boolean): string | null =>
  open ? key : current === key ? null : current;

/** The state with an overlay opened or closed. */
const opened = (state: State, overlay: typeof Overlay.Type, open: boolean): State => {
  switch (overlay.kind) {
    case "pageSize": {
      const pageSizeOpen = openKey(state.pageSizeOpen, overlay.pager, open);
      return pageSizeOpen === state.pageSizeOpen ? state : { ...state, pageSizeOpen };
    }
    case "columnToggle": {
      const columnToggleOpen = openKey(state.columnToggleOpen, overlay.toggle, open);
      return columnToggleOpen === state.columnToggleOpen ? state : { ...state, columnToggleOpen };
    }
    case "rowActions": {
      const rowActionsOpen = openKey(state.rowActionsOpen, overlay.rowId, open);
      return rowActionsOpen === state.rowActionsOpen ? state : { ...state, rowActionsOpen };
    }
  }
};
