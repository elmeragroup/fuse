/**
 * Fuse's DataTable for Effect UI: a table of the consumer's rows that sorts, pages and selects them,
 * shows and hides its columns and sizes them, drawn on Fuse's Table, Button, Checkbox, DropdownMenu,
 * Field and Select, over TanStack Table's core.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so the table is built as the kit builds its components. The consumer's
 *   model holds `DataTable.State`, a fixed Schema of the sorting, the page, the selected rows, the
 *   columns' visibility and widths and which menu or list is open, made with `makeState`. `define<Row>()`
 *   fixes the columns and features once, at module scope. Each render, `derive` reads the rows of
 *   one `Source` at that state into plain data, and `view` draws it. A user's sort, page move,
 *   page-size pick, checkbox press, column toggle or resize sends an `Intent` through `toMsg`, and `update`,
 *   with the same `Source`, applies it. A row press and a row action's pick send an `Event` through
 *   `onEvent`, which `update` does not take. TanStack's core runs inside, at the version React
 *   Fuse's peer takes, in a private engine that hands out plain data only.
 * - Sorting: `sorting.manual` keeps the order of the supplied rows, as TanStack's
 *   `manualSorting` does in React Fuse. The headers still report and change the sort.
 * - Resets: a sort and `FiltersApplied` go back to the first page on the client, as TanStack's auto
 *   reset does in React Fuse. A page-size pick keeps the page's top row in view, as TanStack's
 *   `setPageSize` does. Under `pagination: { manual: true }` nothing resets, so the consumer resets
 *   and fetches, as React Fuse's server-paged demo does in `onPaginationChange`, and a page-size
 *   pick still keeps the top row.
 * - Page moves: each move is gated by the page status the table shows, so two quick Next presses
 *   on the next-to-last page land on the last one, and an unknown total's Next waits for `hasMore`.
 * - Page sizes: a page size is a whole number above zero. The State Schema rejects any other,
 *   `makeState` and a pick ignore it, and the rows-per-page list leaves it out.
 * - Parts: `content` draws `root`, `header` and `body`, as React Fuse's `DataTable.Content` draws
 *   `DataTable.Root`, `Header` and `Body`, and each is a part of its own for a table composed from
 *   them. `root` is `table` with `aria-busy` while `loading`. `header` is `data-table-header` with
 *   the header row's `table-head` cells, `aria-sort` on a column that can sort. `body` is
 *   `data-table-body` with a `row` per row, `data-table-row`, keyed by its id, with one `table-cell`
 *   per shown column and `data-state="selected"` while selected. With no rows it draws up to ten
 *   `data-table-skeleton-row`s while `loading`, as many as the page size, else one
 *   `data-table-empty-row` cell across the shown columns with `empty`, else "No results.". `content`
 *   and `body` take a `row` renderer, as React Fuse's `children`, such as
 *   `(row) => parts.row(row, { pressable: true })`. `sortButton`
 *   is `data-table-sort-button`, a small ghost Button with the label and the direction caret, as
 *   React Fuse's `DataTable.SortButton` draws it; a column that cannot sort shows the plain label.
 *   `pagination` draws `data-table-pagination` with the rows-per-page Field and Select, the
 *   `data-table-page-status` region, `role="status"`, and four outline icon Buttons in
 *   `data-table-page-controls`, which stay focusable when disabled.
 * - Selection: `selectColumn` is React Fuse's, with id `select`: the select-all checkbox,
 *   `data-table-select-all`, named "Select all rows on this page", and each row's checkbox,
 *   `data-table-select-row`, named by `getRowLabel`. Select-all covers the rows the user may select
 *   on the page shown, is checked while all of them are selected and indeterminate while some are,
 *   and a deselect keeps a row the user may not select, as TanStack's page toggle does. A row that
 *   `rowSelection.canSelect` rules out has its checkbox disabled, even when the consumer passes
 *   `disabled: false`. With `rowSelection.multi: false`, React Fuse's
 *   `enableMultiRowSelection: false`, a selection replaces the one before, and the header has no
 *   checkbox: it is named "Selection", visually hidden, in `data-table-selection-header`, which
 *   shrinks the column as the checkbox does. The parts
 *   `selectAll` and `selectRow`, and a renderer's context, draw the same boxes in any column.
 *   `snapshot.selectedRowIds` is TanStack's selected row model: the data's selected rows, in data
 *   order.
 * - Visibility: `columnToggle` is React Fuse's `DataTable.ColumnToggle`, `data-table-column-toggle`:
 *   an outline small button with the `SlidersHorizontal` icon and "Columns", whose menu, aligned to
 *   its end, holds a checkbox item per column a toggle may hide. A pick keeps the menu open. Typing
 *   moves focus to the next item whose shown text starts with what was typed, as Base UI matches an
 *   item's text. A column with `hideable: false`, the selection and actions columns included, keeps
 *   its visibility. A hidden column draws no header cell and no cell, and the empty row spans the
 *   shown columns.
 * - Row press: `row` with `pressable` presses on a click that core's `pressesRegion` takes, as React
 *   Fuse's `DataTable.Row` `onPress`: not a click on a link, button, checkbox, editable region or
 *   other control in the row, nor one that ends a text selection in the row. The row keeps its role,
 *   with no `tabindex`, and takes the recipe's pointer cursor. A row drawn from the consumer's own
 *   `h.tr`, with an `onMount` of its own, presses too.
 * - Row actions: `actionsColumn` is React Fuse's, with id `actions`: a header whose name is
 *   "Actions" in the view's locale, visually hidden, in `data-table-actions-header`, which shrinks
 *   the column, and in each cell, at its end, a ghost icon button with the `DotsThree` icon, `data-table-row-actions`,
 *   named "Actions for" the row's name, that opens the items aligned to its end. An item's
 *   `variant` and `disabled` are React Fuse's `DropdownMenu.Item`'s.
 * - Overrides: the view's `cells` and `headers`, keyed by the definition's column ids, draw over the
 *   definition's renderers, as React Fuse's registered `cellComponents` replace or tweak a cell for
 *   the table. They may send the consumer's own messages and need services, and the view's result
 *   needs what they need, each part only its own: `header` the headers', `body` and `row` the
 *   cells', `content` both. A column id an object inherits, such as `constructor`, takes no
 *   override it does not name.
 * - Header names: a header of the consumer's own, in the definition or the view, carries its
 *   column's name as `aria-label` and visually hidden text. The selection and actions columns name
 *   their headers through `headerName`, in the view's locale, so a header that wraps or replaces
 *   theirs is named "Select all rows on this page" or "Actions" in that locale too, and "Selection"
 *   in place of the first with `rowSelection.multi: false`. A column the
 *   consumer writes by hand around the built-in header names it by its own `name`, unless it sets
 *   `headerName`.
 * - Sizing: a definition with `sizing` lays its table out from a `<colgroup>` of its shown columns'
 *   widths under `table-layout: fixed`, as React Fuse's table with `columnSizingFeature` does, with
 *   React Fuse's layout from core's `resolveTableLayout`. A column takes TanStack's `size`,
 *   `minSize` and `maxSize`, 150, 20 and `Number.MAX_SAFE_INTEGER` when left out, and a saved
 *   `columnSizing` width wins. Each is px at a 16px root font size, which the `<colgroup>` writes
 *   in rem, so the columns grow with the root font size. A pixel table is exactly as wide as its
 *   columns. A column with a `weight`, React Fuse's `columnWeights`, shares the width the px
 *   columns leave by weight within its bounds: the table fills its viewport between its minimum and
 *   maximum widths and hands its container that minimum, which `TableRoot` draws, so a host that
 *   sizes to its content takes it. The server's HTML lays it out with nothing measured. A sized
 *   header cell holds its content in `data-table-head-content` and `data-table-head-label`, which
 *   clip it with an ellipsis, carries `data-column-id`, and in its `<colgroup>` each `<col>`
 *   carries the same.
 * - Resize handle: each shown column that may resize draws React Fuse's `DataTable.ResizeHandle`,
 *   `data-table-resize-handle`, at its header's end: a focusable vertical `separator` named "Resize
 *   Subject column", with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and "160 pixels" as
 *   `aria-valuetext`, whose cell carries the column's name as `aria-label`. The lower bound is the
 *   larger of `minSize` and 32px, or the width or `maxSize` when either is smaller. A column whose
 *   bounds leave it one width draws none. A pointer drag previews the width on the column's `<col>`
 *   and announces it, draws no row, and on release sends one `ColumnSizingCommitted` with the widths
 *   to save. When the consumer declines it, the column shows the width the State holds again. A
 *   canceled pointer or a lost capture commits nothing. Left Arrow and Right Arrow move 10px,
 *   mirrored right to left, Home moves to the lower bound and End to a `maxSize` the column sets,
 *   each committing at once. Enter and a double-click send `ColumnSizeReset`, which drops the saved
 *   width. Its widths, its step and its ARIA values are px at a 16px root font size, as the State's
 *   `columnSizing` stores them, and a drag saves the pointer's travel divided by the root font size
 *   over 16px. A chord with Alt, Control or Meta, or a key an input method composes, is left to the
 *   browser. On a weighted table each input starts from the header cells' rendered widths, and the
 *   first resize that changes a width saves every shown column's px width, held to its bounds. A
 *   weighted drag moves nothing until the pointer has moved 1px on the screen, at any root font
 *   size, holds the table against its other handles' input until it ends, and ends without a commit
 *   when a bound or the layout changes. Its commit carries the saved widths at its press as
 *   `saved`, and `update` saves nothing when one has changed, even through a message of the
 *   consumer's ahead of the release.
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
 *   header renderer gets `sortButton` and `selectAll`, and a cell renderer `selectRow` and
 *   `rowActions`, which send the table's own messages. A renderer that sends the consumer's
 *   messages binds at the view, in `cells` and `headers`.
 * - A row action is data, `{ id, label, variant, disabled }` or `{ kind: "separator" }`, and its
 *   pick sends `RowActionChosen` with the action's `id`. React Fuse's items are `DropdownMenu.Item`
 *   elements with their own `onClick`.
 * - A checkbox press and a column pick carry the next state, as the kit's `Toggled` and `Picked`
 *   ask for it, so `RowToggled`, `PageRowsToggled` and `VisibilityToggled` set it rather than flip
 *   it, as React Fuse's `onCheckedChange` does.
 * - A column toggle's item reads the column's `name` unless `getLabel` says otherwise. React Fuse's
 *   reads the column's id. The kit reads no text from the page, so typeahead matches `getTextLabel`'s
 *   text, else the label when it is text, else the column's `name`.
 * - A row press needs `onEvent`; without it a `pressable` row does not press or take the pointer
 *   cursor.
 * - The kit draws a menu's popup and backdrop inside the row, where React Fuse portals the popup.
 *   The popup is focusable, so a press anywhere in it, a separator's or its padding included, does
 *   not press the row, as in React Fuse. The backdrop is a top-layer popover under the popup, drawn
 *   for a row's actions and the column toggle. It takes a press outside the open menu, which closes
 *   the menu and reaches no link, button or row beneath, as Base UI's backdrop does in React Fuse.
 *   It also covers the menu's trigger, so a press there closes the menu as a press outside it does,
 *   where Base UI leaves the trigger uncovered and its press closes the menu.
 * - A row presses only for a press that begins on the row itself. A press that begins on a control
 *   or a kit layer in the row and ends elsewhere in it presses no row, though its click lands on the
 *   row. React Fuse presses the row then, since it reads where the click lands. Only a primary
 *   press that clicks counts as a start: a right-click, a context menu or a canceled pointer
 *   leaves none, and a click with no pointer behind it, such as a key's, reads only its target.
 * - The kit's modal menu, a row's actions or the column toggle, hides the rest of the page from
 *   assistive technology while open, as DropdownMenu's record says. Base UI's leaves it there.
 * - The kit's checkbox is a `<button>` that keeps an empty indicator while unchecked, as Checkbox's
 *   record says.
 * - A row's actions menu is open in the State, where React Fuse keeps each menu's open state in its
 *   own component, which unmounts with the row or the menu. So the table closes a menu that goes:
 *   - `derive` shows a menu only while its row is on the page shown. For one the state holds open
 *     otherwise, as when the data has not sent the row yet, a refresh drops it or a page move hides
 *     it, the snapshot names `lostRowActions`.
 *   - The view sends the close intent once when the menu the state holds open is not among the
 *     menus a render drew: its row is off the page, or the consumer stopped drawing it, in a cell
 *     override, a `<tr>` of its own or outside the table. It sends it as that render settles, so an
 *     update even a microtask later does not draw the menu open again.
 *   - No other intent closes the menu, as no table intent closes React Fuse's.
 * - The selection and actions columns have a `name`, "Select" and "Actions", as every column does;
 *   neither shows it. In a sized table they are 48px and 76px and do not resize, as in React Fuse.
 * - The view draws a column's resize handle at its header's end whenever the column may resize, and
 *   names the header cell from the first paint. React Fuse draws the handle where a header renderer
 *   places `DataTable.ResizeHandle`, and names the cell once the handle has mounted, after
 *   hydration. A column's `weight` sits in the definition, where React Fuse takes `columnWeights` on
 *   `DataTable.Root` and `DataTable.Content`.
 * - `root` draws a sized table's `<colgroup>`, so `header` stays one `<thead>`; React Fuse's
 *   `DataTable.Header` draws it before its `<thead>`. Here it goes before the table's first section,
 *   so a `<caption>` the view puts first stays first, whether an element or a child component draws
 *   it, and a table composed without `header` still has its `<colgroup>`. It goes into the table a `forward` on the table's element
 *   resolves to, with the layout's style under that table's own `style`, so a forward that wraps the
 *   table, passes it to another component's slot or sets its `style` keeps both. A forward that puts
 *   the table in a headless child's `view` hides it from the sizing, which then draws no
 *   `<colgroup>`.
 * - `ColumnSizingCommitted` carries the widths a resize saves, and a weighted drag's `saved` widths
 *   at its press, as data, where React Fuse hands TanStack an updater it resolves against the latest
 *   widths. `update` merges the widths over the saved ones, and saves nothing when `saved` differs
 *   from the State, as React Fuse's updater keeps the latest widths then.
 * - A drag, a key and a reset hold their widths in the table they are drawn in. React Fuse's weighted
 *   drag holds the TanStack table, so every view of it ignores input until the drag ends. Here a
 *   second view's handle still commits, which changes the layout and ends the drag without a commit.
 * - A key's resize, as any change to the State, runs the view and its cell renderers again. React
 *   Fuse's rows read their widths from the `<colgroup>`, so a row the app memoizes skips its cells.
 * - A drag's end that moved, a key's commit and a reset hold their widths until the render they
 *   cause: on a pixel table their column's, on a weighted table every column's. A reset that gives
 *   its column back a weight holds every column's, as it lays the table out anew. A key, a
 *   double-click or a press on those widths waits for that render, so it starts from the widths the
 *   State holds then, as React Fuse's input does with a render each. It names the widths it changes
 *   and measures them when it starts, from that render's layout. A drag's preview stays until then.
 *   A press that waits starts its drag from where it pressed, and moves it to where its pointer has
 *   moved since. Other columns of a pixel table resize at the same time.
 * - Effect UI gives an event to the innermost element with a handler for it, so the handle keeps
 *   every key, click and double-click from the Effect UI handlers around it, as the kit's Slider input
 *   does. A native listener around it hears the keys the handle leaves alone, as a React Fuse
 *   handler does.
 * - The page the table shows is the state's held to the last page of a known total, the client's
 *   count or the server's `total`, and the status and every move read that page, as in React Fuse's
 *   pagination. `derive` also holds the index in the snapshot's `state`, where React Fuse's table
 *   keeps its own. It leaves the consumer's index as it is, so the server request still reads it.
 * - Under manual paging, a state index past the server's known last page names that last page in
 *   the snapshot's `refetch`. Until the state names it, the snapshot holds no rows, even rows the
 *   server sent for the later page, the table shows as loading, and Last moves to it. The consumer
 *   reads `refetch` where the server's answer arrives, sets the state's page index to it and fetches
 *   that page, or waits for Last. React Fuse shows the rows the server sent there, or "No results."
 *   for none, and its Last moves to that page too.
 * - Under manual paging without a `total`, the total is unknown with no page after this one. The
 *   status reads "Page N", Previous follows the page index, and Next and Last stay disabled. React
 *   Fuse counts the pages the source's one page of rows fills there, so it reads "Page 1 of 1" with
 *   only Last open past the first page. Give a server-paged table its `total`.
 * - A page move lands on the page the status names, without TanStack's page mutators, since the
 *   gate has already decided it. A move or a page-size pick that would land past the largest safe
 *   page index does nothing, and the pager disables that move.
 * - A header with a renderer of its own carries the column's `name` as its `aria-label` and as
 *   visually hidden text, and a sort button with a label of its own carries it as its `aria-label`,
 *   so an icon-only header keeps its name and its text. React Fuse names a header from its content.
 * - A pager takes a `key`, which names its Field and owns its rows-per-page list, so a table can draw
 *   one above its rows and one below; the State holds the open pager's `key`. A column toggle takes
 *   a `key` the same way. React Fuse keeps the open state in each Select and menu.
 * - The rows-per-page label is the Select's own label part, a `div`, where React Fuse's is a Field
 *   `<label>`. Its name is the same.
 * - An enabled page button carries no `aria-disabled`, where Base UI's focusable-when-disabled
 *   Button writes `aria-disabled="false"`; the kit's Button writes it only while disabled.
 * - `State`'s `rowSelection`, `columnVisibility`, `columnToggleOpen`, `rowActionsOpen` and
 *   `columnSizing` are optional keys that decode to their default, so a model saved before they
 *   existed still decodes.
 *   A later release adds its fields the same way.
 * - Give two tables in one view their own `key`, as two kit components need.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { DataTableFilterEntry } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type {
  DateFormatOptions,
  DateTimeFormatOptions,
  NumberFormatOptions,
} from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import type {
  PageStatus,
  PaginationTotal,
} from "@elmeragroup/fuse-core/components/data-table/data-table-pagination-status";
import { dataTableStrings } from "@elmeragroup/fuse-core/components/data-table/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { Fields } from "./data-table-filter";
import type { Facets } from "./internal/data-table-columns";
import type { BodyOptions, RootOptions, RowOptions } from "./internal/data-table-content";
import type { ColumnToggleOptions } from "./internal/data-table-controls";
import type { EnginePageSelection, EngineRow } from "./internal/data-table-engine";
import { Event, Intent } from "./internal/data-table-model";
import type { State } from "./internal/data-table-model";
import { DataTableOwner, RowMenuReader, RowMenuReport } from "./internal/data-table-owner";
import { drawParts } from "./internal/data-table-view";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import type { TagBuilder } from "./internal/styled";

export {
  derive,
  Event,
  Intent,
  makeState,
  Overlay,
  PageMove,
  Pagination,
  Sort,
  State,
  update,
} from "./internal/data-table-model";
export {
  actionsColumn,
  currency,
  date,
  dateTime,
  number,
  selectColumn,
  sortHeader,
  text,
} from "./internal/data-table-view";
export type {
  BodyOptions,
  ColumnToggleOptions,
  DateFormatOptions,
  DateTimeFormatOptions,
  NumberFormatOptions,
  PageStatus,
  PaginationTotal,
  RootOptions,
  RowOptions,
};

/** How the table sorts. Its presence turns sorting on. */
export type SortingFeature = {
  /**
   * Whether the host sorts the rows. Set this to keep source order while sort buttons update
   * `state.sorting`. Defaults to `false`, independently of `pagination.manual`.
   */
  readonly manual?: boolean | undefined;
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
 * How the table sizes its columns. Its presence turns sizing on: the table lays out from a
 * `<colgroup>` of the columns' widths under `table-layout: fixed`, each header cell clips its
 * content, and each column that may resize draws a resize handle at its header's end.
 */
export type SizingFeature = {
  /**
   * Whether the columns may resize, as TanStack's `enableColumnResizing`. `true` when left out. A
   * column with `resizable: false` never does.
   */
  readonly resizing?: boolean | undefined;
};

/** How rows are selected. Every row may be selected, one or many, when left out. */
export type RowSelectionFeature<Row> = {
  /**
   * Whether the user may select a row, as TanStack's `enableRowSelection`. Its checkbox is disabled
   * otherwise. Every row when left out.
   */
  readonly canSelect?: ((row: Row) => boolean) | undefined;
  /**
   * Whether a selection holds more than one row, as TanStack's `enableMultiRowSelection`. Without
   * it a row's selection replaces the one before. `true` when left out.
   */
  readonly multi?: boolean | undefined;
};

/** What the select-all checkbox takes. */
export type SelectAllOptions = {
  /** The checkbox's accessible name. The dictionary's "Select all rows on this page" when left out. */
  readonly label?: string | undefined;
  /**
   * Names the checkbox among the table's components. Give a second select-all of one table its
   * own. `"selectAll"` when left out.
   */
  readonly key?: string | undefined;
};

/** What a row's checkbox takes. */
export type SelectRowOptions = {
  /** The checkbox's accessible name, distinct per row, such as "Select order 4711". */
  readonly label: string;
  /**
   * Whether the checkbox is disabled. A row the user may not select keeps it disabled when this is
   * `false`.
   */
  readonly disabled?: boolean | undefined;
};

/**
 * One action in a row's actions menu, as data. A pick sends `RowActionChosen` with its `id` through
 * the view's `onEvent`.
 *
 * @template Row - The table's row type.
 */
export type RowAction<Row> = {
  readonly kind?: "action" | undefined;
  /** The action's id, which `RowActionChosen` carries. */
  readonly id: string;
  /** The item's text, its accessible name. */
  readonly label: string;
  /** `destructive` draws the item in the `error` color, for an action such as Archive. */
  readonly variant?: "default" | "destructive" | undefined;
  /** Whether the item is disabled for a row. Enabled when left out. */
  readonly disabled?: ((row: Row) => boolean) | undefined;
};

/** A line between groups of a row's actions. */
export type RowActionSeparator = { readonly kind: "separator" };

/**
 * One item of a row's actions menu: an action or a separator.
 *
 * @template Row - The table's row type.
 */
export type RowActionItem<Row> = RowAction<Row> | RowActionSeparator;

/**
 * What a row's actions menu takes.
 *
 * @template Row - The table's row type.
 */
export type RowActionsOptions<Row> = (
  | {
      /** The trigger's accessible name, distinct per row, such as "Actions for order 4711". */
      readonly label: string;
      readonly rowName?: undefined;
    }
  | {
      /** The row's own name. The trigger's name is the dictionary's "Actions for" it. */
      readonly rowName: string;
      readonly label?: undefined;
    }
) & {
  /** The menu's items, in order. */
  readonly items: ReadonlyArray<RowActionItem<Row>>;
};

/**
 * What a header renderer gets: the column, the view's locale, the sort button, which sends the
 * table's own `SortToggled` through the view's `toMsg`, and the select-all checkbox, which sends
 * `PageRowsToggled`.
 *
 * @template M - The message the view sends.
 */
export type HeaderContext<M> = {
  readonly column: ColumnView;
  /** The view's locale. */
  readonly locale: SupportedLocale;
  /**
   * The column's sort button with `label`, the column's name when left out. A label of its own
   * leaves the column's name as the button's name.
   */
  readonly sortButton: (label?: View.Input<M>) => View.Input<M>;
  /**
   * The checkbox that selects every row the user may select on the page shown, or deselects them.
   * It is checked while all of them are selected, and indeterminate while some are.
   */
  readonly selectAll: (options?: SelectAllOptions) => View.Input<M>;
};

/** Draws a column's header for any message type, so a definition at module scope fits every view. */
export type HeaderRenderer = <M>(h: Html.H<M>, context: HeaderContext<M>) => View.Input<M>;

/**
 * What a cell renderer gets: the row, its id and selection, the column, the value, the view's locale
 * and time zone, and the row's checkbox and actions menu, which send the table's own messages.
 *
 * @template Row - The table's row type.
 * @template M - The message the view sends.
 */
export type CellContext<Row, M> = {
  readonly row: Row;
  readonly rowId: string;
  readonly columnId: string;
  /** The column's value for the row, untyped, as TanStack reads it. */
  readonly value: unknown;
  readonly locale: SupportedLocale;
  /** The view's time zone, else the nearest `LocaleProvider`'s, else `undefined` for the runtime's. */
  readonly timeZone: string | undefined;
  readonly selected: boolean;
  /** The row's checkbox, which sends `RowToggled`. A row the user may not select has it disabled. */
  readonly selectRow: (options: SelectRowOptions) => View.Input<M>;
  /**
   * The row's actions menu: a ghost icon button with the `DotsThree` icon, named by `label`, that
   * opens the items aligned to its end. A pick sends `RowActionChosen` through the view's
   * `onEvent`.
   */
  readonly rowActions: (options: RowActionsOptions<Row>) => View.Input<M>;
};

/**
 * Draws a cell for any message type, so a definition at module scope fits every view.
 *
 * @template Row - The table's row type.
 */
export type CellRenderer<Row> = <M>(h: Html.H<M>, context: CellContext<Row, M>) => View.Input<M>;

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
   * The dictionary entry that names the header in the view's locale, over `name`, which
   * `selectColumn` and `actionsColumn` set. A header of the definition's or the view's own over
   * theirs, wrapped or not, carries that name as `aria-label` and visually hidden text. With
   * `rowSelection.multi: false`, `"selectAllOnPage"` names the header "Selection" instead.
   */
  readonly headerName?: "selectAllOnPage" | "actions" | undefined;
  /**
   * Draws each cell. When left out, the cell writes the text the value's own `toString` returns, as
   * TanStack's default cell does, and nothing for a value without one.
   */
  readonly cell?: CellRenderer<Row> | undefined;
  /** Whether the column sorts, when the table sorts. `true` when left out. */
  readonly sortable?: boolean | undefined;
  /**
   * Whether a column toggle lists the column, so the user may hide it, as TanStack's
   * `enableHiding`. `true` when left out.
   */
  readonly hideable?: boolean | undefined;
  /**
   * The column's width in px at a 16px root font size in a table with `sizing`, unless
   * `columnSizing` saves another or `weight` shares the width. TanStack's 150 when left out. The
   * table renders it in rem, so the column grows with the root font size: at a 32px root a `size`
   * of 96 renders 192px wide.
   */
  readonly size?: number | undefined;
  /**
   * The narrowest the column may be, in px at a 16px root font size. TanStack's 20 when left out. A
   * column that may resize stops at the greater of it and 32px, which its handle's 24px target needs.
   */
  readonly minSize?: number | undefined;
  /**
   * The widest the column may be, in px at a 16px root font size. TanStack's
   * `Number.MAX_SAFE_INTEGER` when left out. A `maxSize` below `minSize` wins, as TanStack reads a
   * width.
   */
  readonly maxSize?: number | undefined;
  /**
   * Whether the column may resize in a table with `sizing`, as TanStack's `enableResizing`. `true`
   * when left out. A column that may resize draws a handle at its header's end, unless its bounds
   * leave it one width.
   */
  readonly resizable?: boolean | undefined;
  /**
   * The column's weight in proportional units in a table with `sizing`, as React Fuse's
   * `columnWeights`, such as `12` and `3` for CSS `12fr` and `3fr`. The shown columns with a weight
   * and no `columnSizing` entry share the width the px columns leave by weight, each within its
   * own `minSize` and `maxSize`. The table is never narrower than its px columns and the weighted
   * columns' lower bounds together, and a narrower container scrolls sideways. It fills its
   * container up to its px columns and the weighted maximums together. A weight that is not a
   * positive finite number counts as none. The first resize that changes a width saves px widths
   * for every shown column, and Enter or a double-click on a column's handle gives it back its
   * weight.
   */
  readonly weight?: number | undefined;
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
 * @template Id - The columns' ids, which key the view's `cells` and `headers`.
 */
export type Definition<Row, Id extends string = string> = {
  /** The row's stable id, which keys its view and its state. */
  readonly getRowId: (row: Row) => string;
  readonly columns: ReadonlyArray<Column<Row> & { readonly id: Id }>;
  readonly sorting?: SortingFeature | undefined;
  readonly pagination?: PaginationFeature | undefined;
  readonly rowSelection?: RowSelectionFeature<Row> | undefined;
  readonly sizing?: SizingFeature | undefined;
};

/**
 * Fixes a table's columns and features for a row type. Call it once, at module scope. The
 * definition keeps its columns' ids, which the view's `cells` and `headers` take as keys.
 *
 * @template Row - The table's row type.
 * @returns A function that returns the definition it receives.
 */
export const define =
  <Row>() =>
  <const Id extends string>(definition: Definition<Row, Id>): Definition<Row, Id> =>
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
   * Keep passing the last known total while a page loads, because a count of zero reads as one empty
   * page, which the snapshot's `refetch` then names from any later page.
   */
  readonly total?: PaginationTotal | undefined;
  /**
   * A DataTableFilter's fields and applied filters, which the client applies to the rows. The table
   * reads only the filters the fields admit, the first per field. For server filtering, omit
   * `filter` and pass the server's facets to the filter view as `serverFacets` alone.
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
  /** Whether the table shows it. */
  readonly visible: boolean;
  /** Whether a column toggle lists it. */
  readonly canHide: boolean;
  /**
   * Its width in px at a 16px root font size, as TanStack reads it: the saved width, else its
   * `size`, within its bounds.
   */
  readonly size: number;
  /** Its `minSize` and `maxSize`, TanStack's 20 and `Number.MAX_SAFE_INTEGER` when unset. */
  readonly minSize: number;
  readonly maxSize: number;
  /** Whether it may resize, which needs the definition's `sizing`. */
  readonly canResize: boolean;
};

/**
 * How much of the page shown is selected, among the rows the user may select: `all` of them,
 * `some`, or `none`. A page with no row the user may select reads `none`.
 */
export type PageSelection = EnginePageSelection;

/**
 * One row on the current page: its id, the row, each column's value, whether it is selected and
 * whether the user may select it.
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
  /**
   * The state the snapshot was read at, its page index the one the table shows, and its
   * `rowActionsOpen` a row on that page or `null`.
   */
  readonly state: State;
  /**
   * The id of the row whose actions menu the state holds open while the row is not on the page
   * shown, as when the data has not sent it yet or a refresh dropped it, or `undefined`. The view
   * asks once to close that menu, so the row's return does not reopen it.
   */
  readonly lostRowActions: string | undefined;
  /** Every column, shown or hidden, in the definition's order. */
  readonly columns: ReadonlyArray<ColumnView>;
  /** The rows on the current page. */
  readonly rows: ReadonlyArray<RowView<Row>>;
  /** The rows the filters keep, before paging. */
  readonly rowCount: number;
  /** How much of the page shown is selected, which the select-all checkbox shows. */
  readonly pageSelection: PageSelection;
  /**
   * The ids of the data's rows that are selected, in data order, as TanStack's selected row model
   * reads them: an id the state holds for a row the data does not is left out.
   */
  readonly selectedRowIds: ReadonlyArray<string>;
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

/**
 * What `selectColumn` takes.
 *
 * @template Row - The table's row type.
 */
export type SelectColumnOptions<Row> = {
  /**
   * The accessible name of a row's checkbox, distinct per row, such as
   * `` (order) => `Select order ${order.id}` ``.
   */
  readonly getRowLabel: (row: Row) => string;
};

/**
 * What `actionsColumn` takes.
 *
 * @template Row - The table's row type.
 */
export type ActionsColumnOptions<Row> = {
  /**
   * The row's own name, such as `(product) => product.name`. The trigger's name is the dictionary's
   * "Actions for" it, such as "Actions for 4K Ultra HD Monitor", so no two triggers share a name.
   */
  readonly getRowName: (row: Row) => string;
  /** The menu's items for every row, as data. An item's `disabled` reads the row. */
  readonly items: ReadonlyArray<RowActionItem<Row>>;
};

const LocaleReader = makeLocaleReader("DataTable");

/**
 * What `content` takes.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - The requirements of the table element, the row renderer and the empty row.
 */
export type ContentOptions<Row, Msg, R> = RootOptions<Msg, R> &
  Omit<BodyOptions<Row, Msg, R>, "element" | "loading">;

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
 * The parts a DataTable gives its view's callback. `content` draws `root`, `header` and `body`
 * together; draw them apart to compose the table, as React Fuse's plain parts do.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RH - What the view's `headers` require, which the parts that draw the header carry.
 * @template RC - What the view's `cells` require, which the parts that draw rows carry.
 */
export type Parts<Row, Msg, RH = never, RC = never> = {
  /** The whole table: its header row, and its rows, skeleton rows or empty row. */
  readonly content: <R = never>(
    options?: ContentOptions<Row, Msg, R>
  ) => TagBuilder<Msg, R | RH | RC, "table">;
  /**
   * The table, named and busy while loading, for `header` and `body` to go in. A sized table draws
   * its `<colgroup>` before the first section the view puts in the table, so a caption stays first.
   */
  readonly root: <R = never>(options?: RootOptions<Msg, R>) => TagBuilder<Msg, R, "table">;
  /** The `<thead>` with a header cell per shown column, and each resize handle in a sized table. */
  readonly header: <R = never>(options?: {
    /** The consumer's `h.thead`. `h.thead` when left out. */
    readonly element?: TagBuilder<Msg, R, "thead"> | undefined;
  }) => TagBuilder<Msg, R | RH, "thead">;
  /** The `<tbody>` with the page's rows, skeleton rows or empty row. */
  readonly body: <R = never>(options?: BodyOptions<Row, Msg, R>) => TagBuilder<Msg, R | RC, "tbody">;
  /** One row with a cell per shown column, `data-state="selected"` while selected. */
  readonly row: <R = never>(row: RowView<Row>, options?: RowOptions<Msg, R>) => TagBuilder<Msg, R | RC, "tr">;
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
  /**
   * The select-all checkbox, as a header renderer's `selectAll` draws it. Leave it out of a table with
   * `rowSelection.multi: false`, as `selectColumn` does, because there it can select only the page's
   * last row.
   */
  readonly selectAll: (options?: SelectAllOptions) => View.Input<Msg>;
  /**
   * A row's checkbox, as a cell renderer's `selectRow` draws it. It is keyed by the row's id, so a
   * row draws one.
   */
  readonly selectRow: (row: RowView<Row>, options: SelectRowOptions) => View.Input<Msg>;
  /**
   * A row's actions menu, as a cell renderer's `rowActions` draws it. It is keyed by the row's id,
   * so a row draws one, and the State holds the open one's row id.
   */
  readonly rowActions: (row: RowView<Row>, options: RowActionsOptions<Row>) => View.Input<Msg>;
  /**
   * The column toggle: a button that opens a checkbox item per column a toggle may hide, checked
   * while it shows. A pick sends `VisibilityToggled` and keeps the menu open.
   */
  readonly columnToggle: (options?: ColumnToggleOptions<Msg>) => View.Input<Msg>;
};

/**
 * A cell renderer the view binds, which may send the consumer's own messages and need services.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template R - What the cell requires.
 */
export type ViewCellRenderer<Row, Msg, R = never> = (
  h: Html.H<Msg>,
  context: CellContext<Row, Msg>
) => View.Input<Msg, R>;

/**
 * A header renderer the view binds, which may send the consumer's own messages and need services.
 *
 * @template Msg - The message the view sends.
 * @template R - What the header requires.
 */
export type ViewHeaderRenderer<Msg, R = never> = (
  h: Html.H<Msg>,
  context: HeaderContext<Msg>
) => View.Input<Msg, R>;

/**
 * Options for `view`.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template Id - The definition's column ids.
 * @template RH - What the `headers` require.
 * @template RC - What the `cells` require.
 */
export type ViewOptions<Row, Msg, Id extends string = string, RH = never, RC = never> = {
  /** Names the table's reader and the components inside it. Give two tables in one view their own. */
  readonly key?: string | undefined;
  readonly definition: Definition<Row, Id>;
  /** What `derive` read, which carries the state and the page status the parts draw. */
  readonly snapshot: Snapshot<Row>;
  /** Wraps each of the table's intents in the consumer's message. */
  readonly toMsg: (intent: Intent) => Msg;
  /**
   * Wraps each of the table's events in the consumer's message: a press on a pressable row and a
   * pick in a row's actions menu. Without it a row does not press and a pick sends nothing.
   */
  readonly onEvent?: ((event: Event) => Msg) | undefined;
  /** The locale of the strings and formatted cells, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The time zone date cells format in, over the nearest `LocaleProvider`'s. */
  readonly timeZone?: string | undefined;
  /**
   * Cell renderers by column id, over the definition's. They may send the consumer's own messages,
   * such as a button that opens the row, and need services, which the view's result then needs.
   */
  readonly cells?: { readonly [K in Id]?: ViewCellRenderer<Row, Msg, RC> | undefined } | undefined;
  /**
   * Header renderers by column id, over the definition's. A header drawn here carries the column's
   * `name` as its `aria-label` and as visually hidden text, as a definition's own header does. Over
   * the selection or actions header, it carries that header's name in the view's locale instead.
   * It may need services, as a cell may.
   */
  readonly headers?: { readonly [K in Id]?: ViewHeaderRenderer<Msg, RH> | undefined } | undefined;
};

/**
 * Draws a table from a snapshot, through a callback over its parts. It returns the table's
 * `LocaleReader` around the parts, so a locale change never remounts the page-size select, a
 * checkbox or a menu.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template Id - The definition's column ids.
 * @template RH - What the view's `headers` require.
 * @template RC - What the view's `cells` require.
 * @template RV - What the callback's view requires, the overrides' requirements included.
 * @param h - The consumer's view helper.
 * @param options - The definition, the snapshot, `toMsg`, `onEvent`, the overrides, and the locale
 * and time zone.
 * @param draw - Draws the table from its parts.
 * @returns The reader that draws the parts.
 */
export const view = <Row, Msg, const Id extends string = string, RH = never, RC = never, RV = never>(
  h: Html.H<Msg>,
  options: ViewOptions<Row, Msg, Id, RH, RC>,
  draw: (parts: Parts<Row, Msg, RH, RC>) => View.Content<NoInfer<Msg>, RV>
) =>
  LocaleReader(h, {
    key: options.key,
    view: (reader) => {
      const locale = options.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const timeZone = options.timeZone ?? reader.timeZone;
      const { toMsg, onEvent } = options;
      // The State holds a menu open while its row is off the page, which the snapshot names lost.
      const requested = options.snapshot.state.rowActionsOpen ?? options.snapshot.lostRowActions ?? null;
      return DataTableOwner(h, {
        onEmit: {
          RowPressed: ({ rowId }) => onEvent?.(Event.RowPressed({ rowId })),
          // A menu that is not drawn closes, so its return does not reopen it.
          RowMenuLost: ({ rowId }) =>
            toMsg(Intent.OverlayOpenChanged({ overlay: { kind: "rowActions", rowId }, open: false })),
        },
        view: (owner) =>
          RowMenuReader(h, {
            props: { report: RowMenuReport.Requested({ rowId: requested }) },
            view: () =>
              draw(
                drawParts(h, options, {
                  strings: new LocalizedStringFormatter(locale, dataTableStrings),
                  locale,
                  timeZone,
                  id: reader.id,
                  owner,
                })
              ),
          }),
      });
    },
  });
