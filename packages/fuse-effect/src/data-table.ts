/**
 * Fuse's DataTable for Effect UI: a table of the consumer's rows that sorts and pages them, drawn
 * on Fuse's Table, Button, Field and Select, over TanStack Table's core.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so the table is built as the kit builds its components. The consumer's
 *   model holds `DataTable.State`, a fixed Schema of the sorting, the page and which pager's
 *   rows-per-page list is open, made with `makeState`. `define<Row>()` fixes the columns and
 *   features once, at module scope. Each render, `derive` reads the rows of one `Source` at that
 *   state into plain data, and `view` draws it. A user's sort, page move or page-size pick sends an
 *   `Intent` through `toMsg`, and `update`, with the same `Source`, applies it. TanStack's core runs
 *   inside, at the version React Fuse's peer takes, in a private engine that hands out plain data
 *   only.
 * - Resets: a sort and `FiltersApplied` go back to the first page on the client, as TanStack's auto
 *   reset does in React Fuse. A page-size pick keeps the page's top row in view, as TanStack's
 *   `setPageSize` does. Under `pagination: { manual: true }` nothing resets, so the consumer resets
 *   and fetches, as React Fuse's server-paged demo does in `onPaginationChange`, and a page-size
 *   pick still keeps the top row.
 * - Page moves: each move is gated by the page status the table shows, so two quick Next presses
 *   on the next-to-last page land on the last one, and an unknown total's Next waits for `hasMore`.
 * - Page sizes: a page size is a whole number above zero. The State Schema rejects any other,
 *   `makeState` and a pick ignore it, and the rows-per-page list leaves it out.
 * - Parts: `content` draws `table` with `aria-busy` while `loading`, `data-table-header`, the header
 *   row's `table-head` cells with `aria-sort` on a column that can sort, `data-table-body`, and a
 *   `data-table-row` per row, keyed by its id, with one `table-cell` per column. With no rows it
 *   draws up to ten `data-table-skeleton-row`s while `loading`, as many as the page size, else one
 *   `data-table-empty-row` cell across the columns with `empty`, else "No results.". `sortButton`
 *   is `data-table-sort-button`, a small ghost Button with the label and the direction caret, as
 *   React Fuse's `DataTable.SortButton` draws it; a column that cannot sort shows the plain label.
 *   `pagination` draws `data-table-pagination` with the rows-per-page Field and Select, the
 *   `data-table-page-status` region, `role="status"`, and four outline icon Buttons in
 *   `data-table-page-controls`, which stay focusable when disabled.
 * - Cells: `text`, `number`, `currency`, `date` and `dateTime` draw React Fuse's
 *   `data-table-text`, `data-table-number`, `data-table-currency`, `data-table-date` and
 *   `data-table-date-time` spans through core's formatting, whose style defaults hold for a style
 *   passed as `undefined`. A value of another kind draws its raw text, as React Fuse's registered
 *   cells do. A date cell formats in its own `timeZone`, else the view's, else the nearest
 *   `LocaleProvider`'s. A column with no `cell` writes what the value's own callable `toString`
 *   returns, as TanStack's default cell does, and nothing for a value without one.
 * - Row keys: a column whose `id` names a row key reads `row[id]`, as TanStack's `accessorKey`
 *   does: an array's index, an inherited property and a primitive's, such as a string's `length`.
 * - Strings: in the view's `locale`, else the nearest `LocaleProvider`'s, else `en-US`.
 *
 * **Decided differences from React Fuse**
 *
 * - The state lives in the consumer's model and changes arrive as messages, where React Fuse keeps a
 *   TanStack table in a hook. `derive` builds a fresh table for each call and keeps nothing.
 * - Columns are data with display-only renderers, where React Fuse's are TanStack column defs. A
 *   header renderer gets `sortButton`, which sends the table's own intent.
 * - The page the table shows is the state's held to the last page of a known total, the client's
 *   count or the server's `total`, and the status and every move read that page. React Fuse reads
 *   the state's own index, so a server total that shrinks under a later page shows "Page 9 of 2"
 *   there. `derive` holds only the index it shows, in the snapshot's `state`, and leaves the
 *   consumer's index as it is, so the server request still reads it.
 * - Under manual paging, a state index past the server's known last page names that last page in
 *   the snapshot's `refetch`. Until the state names it, the snapshot holds no rows, even rows the
 *   server sent for the later page, the table shows as loading, and Last moves to it. The consumer
 *   reads `refetch` where the server's answer arrives, sets the state's page index to it and fetches
 *   that page, or waits for Last. React Fuse shows "No results." there, with Last disabled.
 * - Under manual paging without a `total`, the total is unknown with no page after this one. The
 *   status reads "Page N", Previous follows the page index, and Next and Last stay disabled. React
 *   Fuse counts the pages the source's one page of rows fills against the state's own index there,
 *   so it reads "Page 4 of 1" with the same moves open. Give a server-paged table its `total`.
 * - A page move lands on the page the status names, without TanStack's page mutators, since the
 *   gate has already decided it. A move or a page-size pick that would land past the largest safe
 *   page index does nothing, and the pager disables that move.
 * - A header with a renderer of its own carries the column's `name` as its `aria-label` and as
 *   visually hidden text, and a sort button with a label of its own carries it as its `aria-label`,
 *   so an icon-only header keeps its name and its text. React Fuse names a header from its content.
 * - A pager takes a `key`, which names its Field and owns its rows-per-page list, so a table can draw
 *   one above its rows and one below; the State holds the open pager's `key`. React Fuse keeps the
 *   open state in each Select.
 * - The rows-per-page label is the Select's own label part, a `div`, where React Fuse's is a Field
 *   `<label>`. Its name is the same.
 * - An enabled page button carries no `aria-disabled`, where Base UI's focusable-when-disabled
 *   Button writes `aria-disabled="false"`; the kit's Button writes it only while disabled.
 * - A later release adds its fields to `State` as optional keys that decode to a default, so a
 *   model saved against this one still decodes.
 * - Give two tables in one view their own `key`, as two kit components need.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import type { DataTableFilterEntry } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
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
import { pageStatus } from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import type {
  PageStatus,
  PaginationTotal,
} from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { Fields } from "./data-table-filter";
import { facetsOf, filterOnlyColumns, readKey } from "./internal/data-table-columns";
import type { Facets } from "./internal/data-table-columns";
import { drawContent, drawSortButton } from "./internal/data-table-content";
import type { ResolvedColumn } from "./internal/data-table-content";
import { apply, derive as deriveEngine, filteredRowCount } from "./internal/data-table-engine";
import type { EngineColumn, EngineInput, EngineRow, EngineState } from "./internal/data-table-engine";
import { drawPager } from "./internal/data-table-pager";
import {
  isPageIndex,
  isPageSize,
  moveTarget,
  PageSize,
  shownPage,
  shownPageIndex,
} from "./internal/data-table-pages";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import type { TagBuilder } from "./internal/styled";

export type { DateFormatOptions, DateTimeFormatOptions, NumberFormatOptions, PageStatus, PaginationTotal };

/** The page size a table starts with when `makeState` names none, TanStack's own. */
const DEFAULT_PAGE_SIZE = 10;

/** One sorted column. The first in the list sorts first. */
export const Sort = Schema.Struct({ id: Schema.String, desc: Schema.Boolean });

/**
 * The page on screen, a zero-based whole number, and how many rows a page holds, a whole number
 * above zero.
 */
export const Pagination = Schema.Struct({ pageIndex: Schema.Natural, pageSize: PageSize });

/**
 * The table's state in the consumer's model: the `sorting`, the `pagination` and the `key` of the
 * pager whose rows-per-page list is open, or `null`. Make the first one with `makeState`. A later
 * release adds its fields as optional keys that decode to a default, so a model saved against this
 * one still decodes.
 */
export const State = Schema.Struct({
  sorting: Schema.Array(Sort),
  pagination: Pagination,
  pageSizeOpen: Schema.NullOr(Schema.String),
});

/** The table's state. */
export type State = typeof State.Type;

/**
 * The table's first state.
 *
 * @param options - The sorting and the page size the table starts with: none, and 10, when left out.
 * A page size that is not a whole number above zero counts as left out.
 * @returns The state, on the first page with every rows-per-page list closed.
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
});

/** An overlay of the table's that an `OverlayOpenChanged` names: a pager's rows-per-page list. */
export const Overlay = Schema.Struct({ kind: Schema.Literal("pageSize"), pager: Schema.String });

/** A page move: to the first, previous, next or last page. */
export const PageMove = Schema.Literals(["first", "previous", "next", "last"]);

/**
 * What the table's parts send through `toMsg`, and what `update` applies.
 *
 * - `SortToggled`: a press on a column's sort button, `multi` with Shift held, which adds the
 *   column to the sort instead of replacing it.
 * - `PageMoved`: a press on a page button.
 * - `PageSizeChanged`: a rows-per-page pick.
 * - `OverlayOpenChanged`: a pager's rows-per-page list opens or closes.
 * - `FiltersApplied`: the consumer's own, after a filter's `update` reports `applied`.
 */
export const Intent = UiSchema.TaggedEnum({
  SortToggled: { columnId: Schema.String, multi: Schema.Boolean },
  PageMoved: { to: PageMove },
  PageSizeChanged: { size: PageSize },
  OverlayOpenChanged: { overlay: Overlay, open: Schema.Boolean },
  FiltersApplied: {},
});

/** One of the table's intents. */
export type Intent = typeof Intent.Type;

/** How the table sorts. Its presence turns sorting on. */
export type SortingFeature = {
  /** Whether a third press on a sorted column removes its sort. `true` when left out, as in TanStack. */
  readonly removal?: boolean | undefined;
  /** Whether Shift adds a column to the sort. `true` when left out, as in TanStack. */
  readonly multi?: boolean | undefined;
  /** The most columns a multi-column sort holds; the oldest drops out. No cap when left out. */
  readonly maxMultiSortColCount?: number | undefined;
};

/** How the table pages. Its presence turns paging on. */
export type PaginationFeature = {
  /**
   * Whether the server pages the rows. The `Source` then holds one page of rows and its `total`,
   * nothing resets the page, and the consumer fetches on each change.
   */
  readonly manual?: boolean | undefined;
};

/**
 * What a header renderer gets: the column and the sort button, which sends the table's own
 * `SortToggled` through the view's `toMsg`.
 *
 * @template M - The message the view sends.
 */
export type HeaderContext<M> = {
  readonly column: ColumnView;
  /**
   * The column's sort button with `label`, the column's name when left out. A label of its own
   * leaves the column's name as the button's name.
   */
  readonly sortButton: (label?: View.Input<M>) => View.Input<M>;
};

/** Draws a column's header for any message type, so a definition at module scope fits every view. */
export type HeaderRenderer = <M>(h: Html.H<M>, context: HeaderContext<M>) => View.Input<M>;

/**
 * What a cell renderer gets: the row, its id, the column, the value and the view's locale and time
 * zone.
 *
 * @template Row - The table's row type.
 */
export type CellContext<Row> = {
  readonly row: Row;
  readonly rowId: string;
  readonly columnId: string;
  /** The column's value for the row, untyped, as TanStack reads it. */
  readonly value: unknown;
  readonly locale: SupportedLocale;
  /** The view's time zone, else the nearest `LocaleProvider`'s, else `undefined` for the runtime's. */
  readonly timeZone: string | undefined;
};

/**
 * Draws a cell for any message type, so a definition at module scope fits every view.
 *
 * @template Row - The table's row type.
 */
export type CellRenderer<Row> = <M>(h: Html.H<M>, context: CellContext<Row>) => View.Input<M>;

/** What every column takes. */
type ColumnBase<Row> = {
  /**
   * The column's name: its header's text when it has no `header`, and its accessible name. A header
   * with content of its own carries it as `aria-label` and visually hidden text, and a sort button
   * with a label of its own as `aria-label`.
   */
  readonly name: string;
  /** Draws the header. The column's name when left out; `sortHeader` draws its sort button. */
  readonly header?: HeaderRenderer | undefined;
  /**
   * Draws each cell. When left out, the cell writes the text the value's own `toString` returns, as
   * TanStack's default cell does, and nothing for a value without one.
   */
  readonly cell?: CellRenderer<Row> | undefined;
  /** Whether the column sorts, when the table sorts. `true` when left out. */
  readonly sortable?: boolean | undefined;
};

/**
 * One column: a row key as its `id`, which it reads, or any `id` with an `accessor`.
 *
 * @template Row - The table's row type.
 */
export type Column<Row> =
  | (ColumnBase<Row> & { readonly id: keyof Row & string; readonly accessor?: undefined })
  | (ColumnBase<Row> & {
      readonly id: string;
      /**
       * How the column reads a row. A DataTableFilter field of the same id reads the row through
       * it too.
       */
      // oxlint-disable-next-line anti-slop/no-unknown-returns -- a column's value is untyped, as TanStack reads it; the cells parse it through core's cellValueOf
      readonly accessor: (row: Row) => unknown;
    });

/**
 * A table's columns, row ids and features.
 *
 * @template Row - The table's row type.
 */
export type Definition<Row> = {
  /** The row's stable id, which keys its view and its state. */
  readonly getRowId: (row: Row) => string;
  readonly columns: ReadonlyArray<Column<Row>>;
  readonly sorting?: SortingFeature | undefined;
  readonly pagination?: PaginationFeature | undefined;
};

/**
 * Fixes a table's columns and features for a row type. Call it once, at module scope.
 *
 * @template Row - The table's row type.
 * @returns A function that returns the definition it receives.
 */
export const define =
  <Row>() =>
  (definition: Definition<Row>): Definition<Row> =>
    definition;

/**
 * The rows and the server's facts for one render. Pass the same value to `derive`, `update` and,
 * through the snapshot, `view`.
 *
 * @template Row - The table's row type.
 */
export type Source<Row> = {
  /** The rows: all of them on the client, one page under manual paging. */
  readonly data: ReadonlyArray<Row>;
  /**
   * The page total under manual paging, which alone decides Next and Last. `{ kind: "known",
   * pageCount }` reads "Page N of M". `{ kind: "unknown", hasMore }`, for a cursor API, reads "Page
   * N" and keeps Last disabled. Left out, it reads as an unknown total with no page after this one.
   */
  readonly total?: PaginationTotal | undefined;
  /**
   * A DataTableFilter's fields and applied filters, which the client applies to the rows. The table
   * reads only the filters the fields admit, the first per field.
   */
  readonly filter?:
    | { readonly fields: Fields<Row>; readonly filters: ReadonlyArray<DataTableFilterEntry> }
    | undefined;
};

/** One column as the view reads it. */
export type ColumnView = {
  readonly id: string;
  readonly name: string;
  readonly canSort: boolean;
  /** Its sort direction, `false` when it does not sort. */
  readonly sorted: "asc" | "desc" | false;
};

/**
 * One row on the current page.
 *
 * @template Row - The table's row type.
 */
export type RowView<Row> = EngineRow<Row>;

/**
 * What `derive` reads from a source at a state: plain data that `view` draws.
 *
 * @template Row - The table's row type.
 */
export type Snapshot<Row> = {
  /** The state the snapshot was read at, its page index the one the table shows. */
  readonly state: State;
  readonly columns: ReadonlyArray<ColumnView>;
  /** The rows on the current page. */
  readonly rows: ReadonlyArray<RowView<Row>>;
  /** The rows the filters keep, before paging. */
  readonly rowCount: number;
  /** What the pagination shows and allows, or `undefined` for a table that does not page. */
  readonly pageStatus: PageStatus | undefined;
  /**
   * Under manual paging, the page index to fetch when the state's lies past the server's known last
   * page: that last page, which `state` already names. Until the state names it too, the table
   * holds no rows and shows as loading, and Last moves there. `undefined` otherwise.
   */
  readonly refetch: number | undefined;
  /** Each filter field's value counts among the rows every other filter keeps. */
  readonly facets: Facets;
};

/** The engine's input for a definition, a source and a state. */
const engineInput = <Row>(
  definition: Definition<Row>,
  source: Source<Row>,
  state: State
): EngineInput<Row> => {
  const fields = source.filter?.fields ?? {};
  const columns: ReadonlyArray<EngineColumn<Row>> = definition.columns.map((column) => ({
    id: column.id,
    read: column.accessor ?? readKey(column.id),
    sortable: column.sortable ?? true,
    filter: Object.hasOwn(fields, column.id) ? {} : undefined,
  }));
  const engineState: EngineState = {
    sorting: state.sorting,
    pagination: state.pagination,
    columnFilters: source.filter === undefined ? [] : parseColumnFilters(source.filter.filters, fields),
  };
  return {
    getRowId: definition.getRowId,
    columns,
    filterColumns: filterOnlyColumns(fields, new Set(columns.map((column) => column.id))),
    sorting:
      definition.sorting === undefined
        ? undefined
        : {
            removal: definition.sorting.removal ?? true,
            multi: definition.sorting.multi ?? true,
            maxMultiSortColCount: definition.sorting.maxMultiSortColCount,
          },
    paging:
      definition.pagination === undefined
        ? "none"
        : definition.pagination.manual === true
          ? "manual"
          : "client",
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
  const read = deriveEngine(input, (rowCount) =>
    input.paging === "none"
      ? pageIndex
      : shownPageIndex(
          pageIndex,
          totalOf(input, source, () => rowCount)
        )
  );
  const names = new Map(definition.columns.map((column) => [column.id, column.name]));
  const page =
    input.paging === "none"
      ? undefined
      : shownPage(
          pageIndex,
          totalOf(input, source, () => read.rowCount),
          input.paging
        );
  return {
    state: atPage(state, read.pageIndex),
    columns: read.columns.flatMap((column) => {
      const name = names.get(column.id);
      return name === undefined ? [] : [{ ...column, name }];
    }),
    // Rows a server sent for a page past its own total are not the page shown.
    rows: page?.refetch === undefined ? read.rows : [],
    rowCount: read.rowCount,
    pageStatus: page?.status,
    refetch: page?.refetch,
    facets: facetsOf(read.facets),
  };
};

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
    case "OverlayOpenChanged": {
      const { pager } = intent.overlay;
      const pageSizeOpen = intent.open ? pager : state.pageSizeOpen === pager ? null : state.pageSizeOpen;
      return pageSizeOpen === state.pageSizeOpen ? state : { ...state, pageSizeOpen };
    }
    case "FiltersApplied":
      return input.paging === "manual" ? state : atPage(state, 0);
  }
};

const LocaleReader = makeLocaleReader("DataTable");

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
 * not a number shows its raw text.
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
 * not a number shows its raw text.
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

/**
 * What `content` takes.
 *
 * @template Msg - The message the view sends.
 * @template R - The table element's requirements.
 */
export type ContentOptions<Msg, R> = {
  /** The consumer's `h.table`, drawn as the table. `h.table` when left out. */
  readonly element?: TagBuilder<Msg, R, "table"> | undefined;
  /** The table's accessible name, written as `aria-label`. An `aria-label` on `element` wins. */
  readonly label?: string | undefined;
  /**
   * Whether the rows are loading: with no rows the body shows skeleton rows, and the table is busy.
   * A table whose snapshot names a `refetch` shows as loading either way.
   */
  readonly loading?: boolean | undefined;
  /** What the empty row shows. The dictionary's "No results." when left out. */
  readonly empty?: View.Input<Msg> | undefined;
};

/**
 * What `pagination` takes.
 *
 * @template Msg - The message the view sends.
 * @template R - The bar element's requirements.
 */
export type PaginationOptions<Msg, R> = {
  /** The consumer's `h.div`, drawn as the bar. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * Names the pager's Field and its rows-per-page list in the State. Give a second pager of one
   * table its own. `"pagination"` when left out.
   */
  readonly key?: string | undefined;
  /**
   * The rows-per-page choices: each whole number above zero, with the current page size always
   * offered. 10, 25, 50 and 100 when left out.
   */
  readonly pageSizes?: ReadonlyArray<number> | undefined;
  /** The rows-per-page label. The dictionary's when left out. */
  readonly rowsPerPageLabel?: string | undefined;
  /** Writes the page status. The dictionary's "Page N of M" and "Page N" when left out. */
  readonly formatStatus?: ((status: PageStatus) => string) | undefined;
  /** The first-page button's name. The dictionary's when left out. */
  readonly firstPageLabel?: string | undefined;
  /** The previous-page button's name. The dictionary's when left out. */
  readonly previousPageLabel?: string | undefined;
  /** The next-page button's name. The dictionary's when left out. */
  readonly nextPageLabel?: string | undefined;
  /** The last-page button's name. The dictionary's when left out. */
  readonly lastPageLabel?: string | undefined;
};

/**
 * The parts a DataTable gives its view's callback.
 *
 * @template Msg - The message the view sends.
 */
export type Parts<Msg> = {
  /** The whole table: its header row, and its rows, skeleton rows or empty row. */
  readonly content: <R = never>(options?: ContentOptions<Msg, R>) => TagBuilder<Msg, R, "table">;
  /** The rows-per-page select, the page status and the page buttons. */
  readonly pagination: <R = never>(options?: PaginationOptions<Msg, R>) => TagBuilder<Msg, R, "div">;
  /**
   * A column's sort button with `label`, the column's name when left out. A label of its own leaves
   * the column's name as the button's name. A column that cannot sort shows the plain label.
   */
  readonly sortButton: (options: {
    readonly columnId: string;
    readonly label?: View.Input<Msg> | undefined;
  }) => View.Input<Msg>;
};

/**
 * Options for `view`.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type ViewOptions<Row, Msg> = {
  /** Names the table's reader and the components inside it. Give two tables in one view their own. */
  readonly key?: string | undefined;
  readonly definition: Definition<Row>;
  /** What `derive` read, which carries the state and the page status the parts draw. */
  readonly snapshot: Snapshot<Row>;
  /** Wraps each of the table's intents in the consumer's message. */
  readonly toMsg: (intent: Intent) => Msg;
  /** The locale of the strings and formatted cells, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The time zone date cells format in, over the nearest `LocaleProvider`'s. */
  readonly timeZone?: string | undefined;
};

/**
 * Draws a table from a snapshot, through a callback over its parts. It returns the table's
 * `LocaleReader` around the parts, so a locale change never remounts the page-size select.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RV - What the callback's view requires.
 * @param h - The consumer's view helper.
 * @param options - The definition, the snapshot, `toMsg`, and the locale and time zone.
 * @param draw - Draws the table from its parts.
 * @returns The reader that draws the parts.
 */
export const view = <Row, Msg, RV = never>(
  h: Html.H<Msg>,
  options: ViewOptions<Row, Msg>,
  draw: (parts: Parts<Msg>) => View.Content<NoInfer<Msg>, RV>
) =>
  LocaleReader(h, {
    key: options.key,
    view: (reader) => {
      const locale = options.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const timeZone = options.timeZone ?? reader.timeZone;
      return draw(
        drawParts(h, options, new LocalizedStringFormatter(locale, dataTableStrings), locale, timeZone)
      );
    },
  });

/** The parts for one render, in the resolved locale and time zone. */
const drawParts = <Row, Msg>(
  h: Html.H<Msg>,
  { definition, snapshot, toMsg }: ViewOptions<Row, Msg>,
  strings: LocalizedStringFormatter,
  locale: SupportedLocale,
  timeZone: string | undefined
): Parts<Msg> => {
  const views = new Map(snapshot.columns.map((column) => [column.id, column]));
  const columns: ReadonlyArray<ResolvedColumn<Row>> = definition.columns.flatMap((defined) => {
    const column = views.get(defined.id);
    return column === undefined
      ? []
      : [
          {
            view: column,
            header: defined.header,
            ownHeader: defined.header !== undefined && defined.header !== sortHeader,
            cell: defined.cell,
          },
        ];
  });
  const sortToggled = (columnId: string, multi: boolean) => toMsg(Intent.SortToggled({ columnId, multi }));
  const { state } = snapshot;
  return {
    sortButton: ({ columnId, label }) => {
      const column = views.get(columnId);
      return column === undefined ? label : drawSortButton(h, column, label, sortToggled);
    },
    content: (options = {}) =>
      drawContent(
        h,
        {
          columns,
          rows: snapshot.rows,
          pageSize: snapshot.pageStatus === undefined ? undefined : state.pagination.pageSize,
          noResults: strings.format("noResults"),
          locale,
          timeZone,
          sortToggled,
        },
        // A page the table asks the server for shows as loading.
        snapshot.refetch === undefined ? options : { ...options, loading: true }
      ),
    pagination: (options = {}) =>
      drawPager(
        h,
        {
          page: {
            status: snapshot.pageStatus ?? pageStatus(0, { kind: "known", pageCount: 1 }),
            refetch: snapshot.refetch,
          },
          pageSize: state.pagination.pageSize,
          pageSizeOpen: state.pageSizeOpen,
          strings,
          moved: (to) => toMsg(Intent.PageMoved({ to })),
          pageSizeChanged: (size) => toMsg(Intent.PageSizeChanged({ size })),
          pageSizeOpenChanged: (pager, open) =>
            toMsg(Intent.OverlayOpenChanged({ overlay: { kind: "pageSize", pager }, open })),
        },
        options
      ),
  };
};
