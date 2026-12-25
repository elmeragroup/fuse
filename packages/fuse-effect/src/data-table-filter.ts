/**
 * Fuse's DataTableFilter for Effect UI: a bar of filter chips over a table's rows, an add menu that
 * adds them, and an editor per field kind, on the private TanStack engine that DataTable uses.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so the filter is built as the kit builds its components. The
 *   consumer's model holds `DataTableFilter.State`, a fixed Schema of the `filters`, TanStack's
 *   `columnFilters` value as React Fuse writes it, and which overlay is `open`, with what the user
 *   does in it. A user's edit sends an `Intent`, and `update` applies it through core's filter
 *   model, the same pure edits React Fuse's Root runs, and reports `applied` when the filters
 *   changed by value. Composed with a DataTable, the consumer passes the new filters in the table's
 *   `Source` and sends the table `FiltersApplied`, which resets the page on the client, as
 *   TanStack's auto reset does in React Fuse.
 * - Fields: `fields<Row>()({ ... })` takes core's field config with an Effect UI view as each icon:
 *   option, multi-option, text, number, date and boolean fields, a boolean `toggle` among them. A
 *   key that is a row key takes only the kinds its cell type admits, as `defineFilterFields`
 *   checks. How a field reads a row is the rule on `accessor`.
 * - Filters: every read of the `filters`, by `makeState`, `update`, `derive`, the view and a
 *   DataTable's `Source`, keeps the entries core's `parseColumnFilters` admits: the first per field,
 *   of a field the map owns, with a value the field admits. So restored filters, the matching and the
 *   chips agree. React Fuse's view keeps an entry of the field's kind that its config no longer
 *   admits, while TanStack still applies it.
 * - Parts: `bar` draws `data-table-filter-bar`, a `toolbar` named "Filters" unless `label` says
 *   otherwise, with the Trigger, the chip strip and Clear, or the parts its `children` draws: React
 *   Fuse's composed bar, such as a chip template without the Operator. The composition runs once
 *   per render, and the parts its returned elements and the slots of the components it calls hold
 *   are the ones drawn and roved. A part inside a headless child's `view` or a `fallback` is not
 *   drawn, where React Fuse's parts render anywhere under the bar. Each chip is a
 *   `data-table-filter-chip` group named "Status filter", of its Subject, its Operator, a Select
 *   named "Status operator", its Value, which opens the value popover, and its Remove, "Remove Status
 *   filter". A toggle that is on shows only its name and Remove. `clear` draws the plain outline
 *   Clear for elsewhere under the filter, such as a table's empty state. Every part keeps React
 *   Fuse's `data-slot`.
 * - Bar keys and strip: the bar is the kit's `Toolbar`, one Tab stop whose arrow keys move between
 *   the Trigger, each chip's segments and Clear, wrapping. Delete and Backspace on a segment remove
 *   its chip. A vertical wheel turn scrolls the strip sideways until it reaches an end, and a control
 *   that keyboard focus reaches scrolls into view clear of the faded ends. A pointer press focuses
 *   its segment where it is. Until the click, the pressed chip keeps its minimum width, the other
 *   chips keep their widths and a ghost that leaves keeps its place in the strip.
 * - Add menu: the Trigger opens the kit's `Menu`, which is not modal, around a `dialog` named "Add
 *   filter" with its field search. An option, multi-option or boolean field's row opens a submenu
 *   of its values with their counts, its own search and the shared 50-row cap, each tick applying
 *   at once. A toggle's row ticks it on and off. A text, number or date field's row drills in place:
 *   its editor replaces the search and the list, and Back, Escape or a fresh Backspace in an empty
 *   text input return to the list with the search kept. From two typed characters on, the menu also
 *   lists matching option values across every field, "Status › Pending". A search highlights the
 *   first row it shows, quick-search values included, so Enter picks it, and Enter with no row
 *   highlighted submits no form around the filter. The Enter that ends an input method's
 *   composition picks nothing. Tab moves between a drilled editor's controls,
 *   through an input's own stops such as a date input's segments, and from a value submenu's search
 *   to its footer. A Select's open list takes its own Tab: Shift+Tab returns to its trigger, and Tab
 *   moves to the control after it. Tab leaves the menu past the popup's last control, and Shift+Tab
 *   past its first, as Tab from the field search does. The app's own `keydown` handlers in the menu
 *   run first, and a key one of them cancels stays with them. A listener the app adds to its control
 *   with `addEventListener` never hears a Tab that moves between the popup's controls, nor the Enter
 *   that ends a composition, where React Fuse's hears both.
 *   A tap opens the menu
 *   or a submenu without focusing its search, so the on-screen keyboard stays down until the user
 *   taps the search.
 * - Value popover: every chip's Value opens one kit `Popover`, anchored below the whole chip, which
 *   moves from chip to chip. Its title names it. Focus moves to the editor's first control as it
 *   opens and back to the Value as it closes. The strip scrolls the chip, then its Value, into view
 *   as the popover opens on it and again on each `EditRequested` for it, after a press the strip
 *   holds lets the chips go, as React Fuse's Root reveals each `actions.edit`.
 * - Editors: an option, multi-option or boolean field edits a list in an inline kit `Combobox`
 *   whose order is fixed as it opens, the picked values first. A text field applies after a 300ms
 *   pause, on Enter, which also closes, and on every exit. A number field shows a Slider over its
 *   facet range and one or two NumberFields, and refuses a minimum above the maximum. A date field
 *   offers its presets and one or two date inputs, or the consumer's calendar in the `dateEditor`
 *   slot, with the presets in a column beside it from a 40rem viewport up. An operator pick in an
 *   editor's header converts the draft and applies the pair in one write, and a number field's
 *   change to a range takes the facet range's highest value as its end. Enter in an editor's field
 *   never submits a form around the filter.
 * - Ghost chip: an editor that empties its chip while the value popover is open keeps a dashed
 *   ghost of the chip in place, so the popover keeps its anchor, and a value applied to the ghost
 *   puts the filter back at its old place.
 * - Facets: `facets` are the client's, from DataTable's or the standalone `derive`, and
 *   `serverFacets` win per field. A field without counts shows none, and a number field without a
 *   range uses its `min` and `max`, else shows no slider.
 * - Values footer: `valuesFooter` draws Select all, Clear all and Done under each value list, in the
 *   submenus and the option editor alike.
 * - Operator: it follows the value count. While a field's list stays open, a second value brings
 *   back the operator the filter had before that list left it one value, such as `includesAllOf`,
 *   for a tick and for Select all.
 * - Focus: a removal that takes away the focused control moves focus to the chip now in the removed
 *   chip's place, its first segment, else the chip before it, its last segment, else the Trigger,
 *   and Clear sends it to the Trigger, as React Fuse's Root does. A chip the app removes while focus
 *   is in its popover moves focus the same way. Focus that has left the bar and its overlays stays
 *   where it went.
 * - Strings: in the `locale` option, else the nearest `LocaleProvider`'s locale, else `en-US`.
 *   `formatOperator` relabels an operator for one field.
 * - Filter model: the module exports core's filter model under React Fuse's names: `FilterValue`,
 *   `IsoDate`, `FilterKind`, `FilterOperator`, `OperatorTarget`, `DatePresetKey` and `OPERATORS`.
 *
 * **Decided differences from React Fuse**
 *
 * - State lives in the consumer's model and edits arrive as messages, where React Fuse's Root
 *   writes TanStack's `columnFilters` through the table. `derive` gives a standalone filter its
 *   matching rows and facets.
 * - An editor's draft, the ghost chip, the menu's and lists' searches, the values picked as a list
 *   opened and the operator an open list brings back live in `State.open`, where React Fuse's Root
 *   and editors hold them in component state. Effect UI sends no message when a prop changes, so a draft that follows the applied
 *   filter, and a ghost that keeps its chip's place, live beside the filters that `update` changes.
 *   A refill reads its place from the ghost, so the intent that refills carries no position. An
 *   open editor that draws a filter a host restored sends `FilterShown`, so its draft and its
 *   chip's ghost end then, as React Fuse drops them on that render, however many restores follow.
 * - The add menu's popup is the kit's menu popup, `presentation` around its search, with the
 *   `dialog` named "Add filter" inside it. React Fuse's popup is itself the dialog. A value
 *   submenu's dialog is named by its field the same way.
 * - The Trigger's `id`, each chip's and each Value's come from the filter's place in the view, so
 *   an open overlay keeps its anchor while the bar redraws.
 * - An enabled Trigger, segment or Clear carries no `aria-disabled`, where Base UI's toolbar writes
 *   `aria-disabled="false"`, as Fuse's Toolbar for Effect UI records.
 * - The search inputs are the kit's, `type="search"` with `role="searchbox"`, where Base UI's
 *   searchbox role comes from the type alone.
 * - A date field sets its own `timeZone`, where React Fuse's filter function and Root take one zone
 *   for the table. A multi-option field counts each value its cell's array holds, or what its own
 *   `getUniqueValues` returns, where React Fuse's needs the column's `getUniqueValues`.
 * - The date editor reads today's date at each render, where React Fuse reads it once per opening.
 * - The option editor highlights its first shown value as it takes focus, as Base UI's inline
 *   Combobox does as it mounts, by sending the kit's search one ArrowDown, since the kit's inline
 *   list has no prop that seeds a highlight.
 * - A field row whose value submenu is open stays highlighted while the pointer is in the submenu,
 *   as the kit's filterable `Menu` keeps it, where Base UI's moves the highlight off it and keeps
 *   only `data-popup-open`. In forced-colors mode both fill the row apart from a closed one.
 * - A value submenu's popup stands beside its row inside the add menu's popup, where the kit's
 *   `Menu` resolves a submenu's parent as the nearest menu, and React Fuse portals it. The rows
 *   stand in a box of their own, and the kit's `menu` beside them owns the shown rows and the
 *   quick-search group through `aria-owns`, so it owns no submenu dialog. An open row's and the open
 *   Trigger's `aria-controls` name the dialog they open first. A closing submenu draws no rows
 *   during its exit.
 * - A tap that opens a value submenu leaves focus on the tapped row, where React Fuse's leaves it
 *   on the Trigger. Either way no search takes focus until the user taps it, so the on-screen
 *   keyboard stays down. The kit's menu keeps a submenu open only while focus stays on its row or
 *   inside it.
 * - An open value list keeps the order it took as it opened, its picked values and the rest, as
 *   React Fuse's does, with the current labels and live counts. An option the list opened
 *   with that the field no longer offers leaves at once, where React Fuse's open list keeps its row
 *   until it closes.
 * - Each editor marks its first control `autofocus`, which the kit popover's and menu's initial
 *   focus read, where Base UI's `initialFocus` takes a ref.
 * - `valuesFooter` draws one footer for every value list, the submenus' and the option editor's, as
 *   React Fuse's docs compose one shared footer in both. Its `fields` ignore an id the map does not
 *   own, where React Fuse throws.
 * - `EditRequested` opens a field's editor from code, as React Fuse's `actions.edit` does. React
 *   Fuse's `onActiveFieldChange` has no callback: the consumer reads `state.open`.
 * - An applied filter's type is `FilterEntry`, and the list's is `State["filters"]`, where React
 *   Fuse's subpath names them `DataTableFilterEntry` and `DataTableFilterState`. A consumer reads
 *   this module as a namespace, which supplies the `DataTableFilter` qualifier that React Fuse's
 *   names carry, as it does for `DataTableFilter.Field`.
 * - `parseColumnFilters` takes the map `fields` returns and returns `FilterEntry` values, where
 *   React Fuse's entry passes core's parser through, typed with `FilterFieldMap` and
 *   `DataTableFilterEntry`. So a map whose icons are not view functions fails to compile here.
 * - Two bars over one state, such as one for phones and one for desktop, are two `view`s, where
 *   React Fuse draws two `Bar`s in one Root. Each needs its own `key`, as two kit components do.
 *   `State.open` names the view that draws the overlay in its `view` key, so an overlay opens only
 *   in the bar it was opened from, as in React Fuse. An overlay whose view leaves the page moves to
 *   a view that is left, with its draft. One whose view is hidden with `display: none` moves to the
 *   first view that shows.
 * - A press outside the value popover reaches the filter through the kit's dialog, which can
 *   deliver its close after a later press on another chip's Value. A script `click()` on the strip
 *   in a tap's `pointerup` handler can then close the popover the tap opened. React Fuse's popover
 *   handles both presses in order.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { AnyFilterFacets } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import type {
  FilterKind,
  FilterOperator,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { parseColumnFilters as parseCoreFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { facetsOf, filterOnlyColumns } from "./internal/data-table-columns";
import type { Facets } from "./internal/data-table-columns";
import { filterRows } from "./internal/data-table-engine";
import { plainClear } from "./internal/filter-bar";
import type { BarParts, ChipParts } from "./internal/filter-bar";
import { contextOf } from "./internal/filter-context";
import type {
  ChipFilter,
  DateEditorSlot,
  DateEditorState,
  ValuesFooterAction,
  ValuesFooterOptions,
} from "./internal/filter-context";
import type { Fields } from "./internal/filter-fields";
import type { FilterEntry, Intent, State } from "./internal/filter-state";
import { drawBar } from "./internal/filter-view";
import type { BarOptions } from "./internal/filter-view";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";

export type { DatePresetKey } from "@elmeragroup/fuse-core/components/data-table-filter/date-presets";
export { OPERATORS } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
export type {
  FilterKind,
  FilterOperator,
  FilterValue,
  IsoDate,
  OperatorTarget,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
export { fields } from "./internal/filter-fields";
export type {
  BooleanField,
  DateField,
  Field,
  Fields,
  FilterIcon,
  FilterOption,
  MultiOptionField,
  NumberField,
  OptionField,
  TextField,
  ToggleField,
} from "./internal/filter-fields";
export {
  Draft,
  FilterEntry,
  Ghost,
  Intent,
  makeState,
  Open,
  OpenRequest,
  State,
  update,
} from "./internal/filter-state";
export type { Updated } from "./internal/filter-state";
export type {
  BarOptions,
  BarParts,
  ChipFilter,
  ChipParts,
  DateEditorSlot,
  DateEditorState,
  Facets,
  ValuesFooterAction,
  ValuesFooterOptions,
};

/**
 * Parses applied filters from untrusted input, such as a URL or a request body. An entry stays only
 * when its id is a field of the map, its value is well formed for that field's kind, its operator is
 * one the field allows and every option value is one of the field's options. The first admissible
 * entry per field wins, and input that is not an array gives no filters.
 *
 * @template Row - The table's row type.
 * @param input - The parsed JSON, of any shape.
 * @param map - The fields.
 * @returns The filters the fields admit, for `makeState` or `State`'s `filters`.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the parse boundary: a URL or a request body
export const parseColumnFilters: <Row>(input: unknown, map: Fields<Row>) => ReadonlyArray<FilterEntry> =
  parseCoreFilters;

/**
 * What a standalone filter reads from its rows.
 *
 * @template Row - The table's row type.
 */
export type Snapshot<Row> = {
  /** The rows every filter keeps, in their order. */
  readonly rows: ReadonlyArray<Row>;
  /** Each field's value counts among the rows every other filter keeps, and a number field's range. */
  readonly facets: Facets;
};

/**
 * Filters rows without a table, through the same engine and matching as DataTable.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param data - The rows.
 * @param state - The filter's state.
 * @returns The rows the filters keep and the facets.
 */
export const derive = <Row>(map: Fields<Row>, data: ReadonlyArray<Row>, state: State): Snapshot<Row> => {
  const match = filterRows(filterOnlyColumns(map, new Set()), data, parseColumnFilters(state.filters, map));
  return { rows: match.rows, facets: facetsOf(match.facets, map) };
};

const LocaleReader = makeLocaleReader("DataTableFilter");

/** What `clear` takes. */
export type ClearOptions = {
  /** The button's text. The dictionary's "Clear filters" when left out. */
  readonly label?: string | undefined;
};

/**
 * The parts a DataTableFilter gives its view's callback.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type Parts<Row, Msg> = {
  /** The bar, with the add menu and the value popover: the Trigger, the chips and Clear by default. */
  readonly bar: <R = never>(options?: BarOptions<Row, Msg, R>) => View.Content<Msg, R>;
  /**
   * The plain outline Clear, for elsewhere under the filter, such as a table's empty state. It draws
   * nothing while no filter is applied.
   */
  readonly clear: (options?: ClearOptions) => View.Input<Msg, never>;
};

/**
 * Options for `view`.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type ViewOptions<Row, Msg> = {
  /**
   * Names the filter's reader and the components inside it. Give two filters in one view their own.
   *
   * It also names the view in the state. Give each of two views over one state its own, such as
   * `"phone"` and `"desktop"`, so an overlay opens only in the bar the user pressed. Views that share
   * a name, or have none, each draw the open overlay.
   */
  readonly key?: string | undefined;
  readonly fields: Fields<Row>;
  readonly state: State;
  /**
   * Each field's facets in core's shape, from DataTable's or the standalone `derive`. A field
   * without counts shows no count. A server filter leaves them out, since the client's rows are one
   * page.
   */
  readonly facets?: Facets | undefined;
  /**
   * The server's facets, which win per field over `facets`. A field the server leaves out takes its
   * counts and range from `facets` when they are given, and shows none when neither has them.
   */
  readonly serverFacets?: AnyFilterFacets | undefined;
  /** Wraps each of the filter's intents in the consumer's message. */
  readonly toMsg: (intent: Intent) => Msg;
  /** The locale of the strings, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /**
   * An operator's label for one field. Return `undefined` to keep the dictionary's. The field id
   * lets one field relabel an operator without changing every field of its kind.
   */
  readonly formatOperator?:
    | ((operator: FilterOperator, kind: FilterKind, fieldId: string) => string | undefined)
    | undefined;
  /**
   * The date editor's body in place of the date inputs, such as Fuse's `Calendar` or
   * `RangeCalendar`, drawn by the consumer from the editor's state. The presets and the header
   * stay, and from a 40rem viewport up the presets stand in a column beside it. Keep the calendar
   * in the consumer's own modules, so the filter's entry carries none.
   */
  readonly dateEditor?: DateEditorSlot<Row, Msg> | undefined;
  /** The actions under each value list: Select all, Clear all and Done. None when left out. */
  readonly valuesFooter?: ValuesFooterOptions | undefined;
};

/**
 * Draws a filter from its state, through a callback over its parts. It returns the filter's
 * `LocaleReader` around the parts, so a locale change never remounts the bar or its overlays.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RV - What the callback's view requires.
 * @param h - The consumer's view helper.
 * @param options - The fields, the state, the facets, `toMsg`, the locale and the editors' slots.
 * @param draw - Draws the filter from its parts.
 * @returns The reader that draws the parts.
 */
export const view = <Row, Msg, RV = never>(
  h: Html.H<Msg>,
  options: ViewOptions<Row, Msg>,
  draw: (parts: Parts<Row, Msg>) => View.Content<NoInfer<Msg>, RV>
) =>
  LocaleReader(h, {
    key: options.key,
    view: (reader) => {
      const locale = options.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const ctx = contextOf(h, options, locale, reader.id);
      return draw({
        bar: (barOptions) => drawBar(ctx, barOptions),
        clear: (clearOptions = {}) => plainClear(ctx, clearOptions.label),
      });
    },
  });
