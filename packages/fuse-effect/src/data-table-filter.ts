/**
 * Fuse's DataTableFilter for Effect UI: a bar of filter chips over a table's rows, with a menu that
 * adds them, on the private TanStack engine that DataTable uses.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so the filter is built as the kit builds its components. The
 *   consumer's model holds `DataTableFilter.State`, a fixed Schema of the `filters`, TanStack's
 *   `columnFilters` value as React Fuse writes it, and which overlay is `open`. A user's edit sends
 *   an `Intent`, and `update` applies it through core's filter model, the same pure edits React
 *   Fuse's Root runs, and reports `applied` when the filters changed by value. Composed with a
 *   DataTable, the consumer passes the new filters in the table's `Source` and sends the table
 *   `FiltersApplied`, which resets the page on the client, as TanStack's auto reset does in React
 *   Fuse.
 * - Fields: `fields<Row>()({ ... })` takes core's field config with an Effect UI view as each icon.
 *   This release takes boolean toggle fields, a scope such as "My orders" that is on or off. How a
 *   field reads a row is the rule on `accessor`.
 * - Filters: every read of the `filters`, by `makeState`, `update`, `derive`, the view and a
 *   DataTable's `Source`, keeps the entries core's `parseColumnFilters` admits: the first per field,
 *   of a field the map owns, with a value the field admits. So restored filters, the matching and the
 *   chips agree. React Fuse's view keeps an entry of the field's kind that its config no longer
 *   admits, while TanStack still applies it.
 * - Parts and their `data-slot`: `bar` draws `data-table-filter-bar`, a `toolbar` named "Filters"
 *   unless `label` says otherwise, `data-table-filter-bar-row`, the Trigger,
 *   `data-table-filter-trigger`, named "Filter", the strip, `data-table-filter-chips`, one
 *   `data-table-filter-chip` group per filter named "My orders filter", with its
 *   `data-table-filter-subject` and its Remove, `data-table-filter-remove`, named "Remove My orders
 *   filter", and Clear, `data-table-filter-clear`, named "Clear filters", while any filter is
 *   applied, as React Fuse draws them. The bar is the kit's `Toolbar`, one Tab stop whose arrow
 *   keys move between the Trigger, each Remove and Clear, wrapping, as Base UI's toolbar does. A
 *   vertical wheel turn scrolls the strip sideways until it reaches an end, and a control that
 *   keyboard focus reaches scrolls into view clear of the strip's faded ends, as React Fuse's do. A
 *   control a pointer press focuses stays where it is, under the pointer.
 * - Add menu: the Trigger opens Fuse's DropdownMenu, which is not modal, with one checkbox row per
 *   toggle field, `data-table-filter-field` with `data-toggle`, in config order. A row ticks its
 *   toggle on and off and keeps the menu open, and ends with the count of rows the toggle keeps,
 *   while the facets know it, and a decorative switch, as React Fuse's toggle row does.
 * - Focus: a removal that takes away the focused control moves focus to the chip now in the removed
 *   chip's place, else the chip before it, else the Trigger, and Clear sends it to the Trigger, as
 *   React Fuse's Root does. Focus that has left the bar stays where it went.
 * - Strings: in the `locale` option, else the nearest `LocaleProvider`'s locale, else `en-US`.
 *
 * **Decided differences from React Fuse**
 *
 * - State lives in the consumer's model and edits arrive as messages, where React Fuse's Root
 *   writes TanStack's `columnFilters` through the table. `derive` gives a standalone filter its
 *   matching rows and facets.
 * - The add menu is the kit's menu, which the kit names after the Trigger, "Filter", and the Trigger
 *   says `aria-haspopup="menu"`. The Trigger's `id` comes from the filter's place in the view, so the
 *   menu keeps its anchor while the bar redraws. React Fuse's is a `dialog` named "Add filter" around a search field
 *   and the menu. This release has no search field, value submenus, operator or value segments, or
 *   editors: they come with the other field kinds.
 * - An enabled Trigger, Remove or Clear carries no `aria-disabled`, where Base UI's toolbar writes
 *   `aria-disabled="false"`, as Fuse's Toolbar for Effect UI records.
 * - A date field sets its own `timeZone`, where React Fuse's filter function takes one zone for the
 *   table. No field of this release reads it.
 * - Give two filters in one view their own `key`, as two kit components need.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Equal from "effect/Equal";
import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { Toolbar as KitToolbar } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { dataTableFilterVariants } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import type { BooleanFilterField } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import {
  filterValuesEqual,
  findFilter,
  isFilterValue,
  isToggleOn,
  removeFilter,
  toggleBoolean,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type {
  DataTableFilterEntry,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import { dataTableFilterStrings } from "@elmeragroup/fuse-core/components/data-table-filter/intl/index";
import { menuItemClass } from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import { switchVariants } from "@elmeragroup/fuse-core/components/switch/switch-variants";
import { scrollStripOnWheel } from "@elmeragroup/fuse-core/dom/data-table-filter/strip-wheel";
import { numberFormat } from "@elmeragroup/fuse-core/internal/intl-cache";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { menuPopupShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/menu";

import { Button } from "./button";
import { DropdownMenu } from "./dropdown-menu";
import { Funnel, X, XCircle } from "./icons";
import { facetsOf, filterOnlyColumns } from "./internal/data-table-columns";
import type { Facets } from "./internal/data-table-columns";
import { filterRows } from "./internal/data-table-engine";
import { elementMount, mountPart } from "./internal/element-mount";
import { BarFocusKeeper, revealKeyboardFocus } from "./internal/filter-bar-focus";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

export type { Facets };

/**
 * An icon in a field's menu row and chip: a view that draws for any message, such as `User` from
 * `@elmeragroup/fuse-effect/icons`.
 */
export type FilterIcon = <M>(h: Html.H<M>) => View.Input<M>;

/**
 * A boolean toggle field: a scope such as "My orders" that is on or off. Its menu row ticks the
 * filter on and off, its chip is its name and Remove, and it admits only `is` `true`.
 *
 * @template Row - The table's row type.
 */
export type ToggleField<Row> = Omit<BooleanFilterField<FilterIcon>, "toggle" | "operators"> & {
  readonly toggle: true;
  /**
   * How the field reads a row. Composed with a DataTable that has a column of the field's id, the
   * field reads that column, as the column's own `accessor` or key. Otherwise it reads through this,
   * else `row[id]`, as TanStack's `accessorKey` does. That key may be an array's index, such as
   * `"1"` of a tuple, or an inherited property, such as a getter of the row's class.
   */
  // oxlint-disable-next-line anti-slop/no-unknown-returns -- a field reads an untyped cell, which core's filter matching parses
  readonly accessor?: ((row: Row) => unknown) | undefined;
};

/**
 * One filter field.
 *
 * @template Row - The table's row type.
 */
export type Field<Row> = ToggleField<Row>;

/**
 * A fields map, by field id: the column id or row key it filters.
 *
 * @template Row - The table's row type.
 */
export type Fields<Row> = { readonly [fieldId: string]: Field<Row> };

/**
 * Pins a fields map to a row type. Pass the row type once, and TypeScript keeps the map's literal
 * type.
 *
 * @template Row - The table's row type.
 * @returns A function that returns the map it receives.
 */
export const fields =
  <Row>() =>
  <const F extends Fields<Row>>(map: F): F =>
    map;

/** One filter value, parsed through core's filter model. */
const FilterValueSchema = Schema.declare<FilterValue>(isFilterValue, { expected: "a Fuse filter value" });

/** One applied filter: the field id and its value, TanStack's `columnFilters` entry. */
export const FilterEntry = Schema.Struct({ id: Schema.String, value: FilterValueSchema });

/**
 * The field of an id, when the map owns one. An id such as `"toString"` names no field, though the
 * map inherits a member of that name.
 */
const fieldOf = <Row>(map: Fields<Row>, id: string): Field<Row> | undefined =>
  Object.hasOwn(map, id) ? map[id] : undefined;

/** The overlay of the filter that is open: the add menu, or none. */
export const Open = Schema.NullOr(Schema.Struct({ kind: Schema.Literal("add") }));

/** Which overlay of the filter is open. */
export type Open = typeof Open.Type;

/**
 * The filter's state in the consumer's model: the applied `filters`, in chip order, and which
 * overlay is `open`. Make the first one with `makeState`. A later release adds its fields as
 * optional keys that decode to a default, so a model saved against this one still decodes.
 */
export const State = Schema.Struct({ filters: Schema.Array(FilterEntry), open: Open });

/** The filter's state. */
export type State = typeof State.Type;

/**
 * The filter's first state.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param filters - The filters applied at first, such as a toggle that starts on, or a list restored
 * from a URL. It keeps the first entry per field, of a field the map owns, with a value the field
 * admits. None when left out.
 * @returns The state, with no overlay open.
 */
export const makeState = <Row>(
  map: Fields<Row>,
  filters: ReadonlyArray<DataTableFilterEntry> = []
): State => ({
  filters: parseColumnFilters(filters, map),
  open: null,
});

/**
 * What the filter's parts send through `toMsg`, and what `update` applies.
 *
 * - `BooleanPicked`: a pick of `true` or `false` on a boolean field. On a toggle, `true` turns it
 *   on, or off when it is on, and `false` changes nothing.
 * - `Removed`: a chip's Remove.
 * - `Cleared`: Clear.
 * - `OpenChanged`: an overlay opens or closes.
 */
export const Intent = UiSchema.TaggedEnum({
  BooleanPicked: { fieldId: Schema.String, picked: Schema.Boolean },
  Removed: { fieldId: Schema.String },
  Cleared: {},
  OpenChanged: { open: Open },
});

/** One of the filter's intents. */
export type Intent = typeof Intent.Type;

/** The state `update` returns, and whether the filters changed. */
export type Updated = {
  readonly state: State;
  /**
   * Whether the filters changed by value. Send the table `FiltersApplied` then. Opening an overlay
   * or a pick that changes nothing leaves it `false`, so the page stays.
   */
  readonly applied: boolean;
};

/** Whether two filter lists say the same thing, entry by entry, in order. */
const sameFilters = (
  left: ReadonlyArray<DataTableFilterEntry>,
  right: ReadonlyArray<DataTableFilterEntry>
): boolean =>
  left.length === right.length &&
  left.every((entry, index) => {
    const other = right[index];
    return other !== undefined && other.id === entry.id && filterValuesEqual(entry.value, other.value);
  });

/**
 * Applies one intent to the filter's state through core's filter model.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param state - The filter's state.
 * @param intent - What the user did.
 * @returns The next state, and whether its filters changed.
 */
export const update = <Row>(map: Fields<Row>, state: State, intent: Intent): Updated => {
  // The state as the fields admit it, the same object when it already is, so a duplicated or
  // retired entry leaves with any intent, and only a change to the admitted filters counts.
  const current = parseColumnFilters(state.filters, map);
  const canonical = sameFilters(state.filters, current) ? state : { ...state, filters: current };
  const filtered = (filters: ReadonlyArray<DataTableFilterEntry>): Updated =>
    sameFilters(current, filters)
      ? { state: canonical, applied: false }
      : { state: { ...canonical, filters: [...filters] }, applied: true };
  switch (intent._tag) {
    case "BooleanPicked": {
      const field = fieldOf(map, intent.fieldId);
      return filtered(
        field === undefined ? current : toggleBoolean(current, intent.fieldId, field, intent.picked, "is")
      );
    }
    case "Removed":
      return filtered(removeFilter(current, intent.fieldId));
    case "Cleared":
      return filtered([]);
    case "OpenChanged":
      return {
        state: Equal.equals(canonical.open, intent.open) ? canonical : { ...canonical, open: intent.open },
        applied: false,
      };
  }
};

/**
 * What a standalone filter reads from its rows.
 *
 * @template Row - The table's row type.
 */
export type Snapshot<Row> = {
  /** The rows every filter keeps, in their order. */
  readonly rows: ReadonlyArray<Row>;
  /** Each field's value counts among the rows every other filter keeps. */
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
  return { rows: match.rows, facets: facetsOf(match.facets) };
};

const LocaleReader = makeLocaleReader("DataTableFilter");

const slots = dataTableFilterVariants();

const switchSlots = switchVariants({ size: "sm" });

/**
 * The chip strip's scrolling, as a headless part: a vertical wheel turn scrolls the strip sideways
 * until it reaches an end, and a control that keyboard focus reaches scrolls into view.
 */
const ChipStrip = mountPart(
  "FuseDataTableFilterChipStrip",
  elementMount("Fuse.DataTableFilter.ScrollChipStrip", (strip) => {
    const stopWheel = scrollStripOnWheel(strip);
    const stopReveal = revealKeyboardFocus(strip);
    return () => {
      stopWheel?.();
      stopReveal();
    };
  })
);

/** The toolbar item of the Trigger. */
const TRIGGER_ITEM = "trigger";

/** The toolbar item of Clear. */
const CLEAR_ITEM = "clear";

/** The toolbar group of a chip. */
const chipGroup = (fieldId: string): string => `chip:${fieldId}`;

/** The toolbar item of a chip's Remove. */
const removeItem = (fieldId: string): string => `remove:${fieldId}`;

/**
 * What `bar` takes.
 *
 * @template Msg - The message the view sends.
 * @template R - The bar element's requirements.
 */
export type BarOptions<Msg, R> = {
  /** The consumer's `h.div`, drawn as the toolbar. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /** The toolbar's name. The dictionary's "Filters" when left out; an `aria-label` on `element` wins. */
  readonly label?: string | undefined;
};

/**
 * The parts a DataTableFilter gives its view's callback.
 *
 * @template Msg - The message the view sends.
 */
export type Parts<Msg> = {
  /** The bar: the Trigger and its add menu, the chips and Clear. */
  readonly bar: <R = never>(options?: BarOptions<Msg, R>) => View.Content<Msg, R>;
};

/**
 * Options for `view`.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type ViewOptions<Row, Msg> = {
  /** Names the filter's reader and the components inside it. Give two filters in one view their own. */
  readonly key?: string | undefined;
  readonly fields: Fields<Row>;
  readonly state: State;
  /**
   * Each field's facets in core's shape, from DataTable's or the standalone `derive`, or the
   * server's. A field without counts shows no count.
   */
  readonly facets?: Facets | undefined;
  /** Wraps each of the filter's intents in the consumer's message. */
  readonly toMsg: (intent: Intent) => Msg;
  /** The locale of the strings, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
};

/**
 * Draws a filter from its state, through a callback over its parts. It returns the filter's
 * `LocaleReader` around the parts, so a locale change never remounts the bar or its menu.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @template RV - What the callback's view requires.
 * @param h - The consumer's view helper.
 * @param options - The fields, the state, the facets, `toMsg` and the locale.
 * @param draw - Draws the filter from its parts.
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
      const triggerId = reader.id("trigger");
      return draw({ bar: (barOptions) => drawBar(h, options, locale, triggerId, barOptions) });
    },
  });

/**
 * The bar for one render, in the resolved locale. The Trigger takes `triggerId`, which stays the
 * same across renders: the kit numbers a trigger without an id by call, so the toolbar's own redraw
 * would give it a new one and the open menu would lose its anchor.
 */
const drawBar = <Row, Msg, R>(
  h: Html.H<Msg>,
  { fields: map, state, facets, toMsg }: ViewOptions<Row, Msg>,
  locale: SupportedLocale,
  triggerId: string,
  { element, label }: BarOptions<Msg, R> = {}
) => {
  const strings = new LocalizedStringFormatter(locale, dataTableFilterStrings);
  const filters = parseColumnFilters(state.filters, map);
  // Each field with its applied value, resolved once for the menu rows and the chips.
  const resolved = Object.keys(map).flatMap((id) => {
    const field = fieldOf(map, id);
    if (field === undefined) return [];
    const applied = findFilter(filters, id);
    return [{ id, field, applied, checked: isToggleOn(field, applied) }];
  });
  const byId = new Map(resolved.map((entry) => [entry.id, entry]));
  // The chips in the order the filters were applied.
  const chips = filters.flatMap((entry) => byId.get(entry.id) ?? []);
  const empty = chips.length === 0;
  const items = [
    { value: TRIGGER_ITEM },
    ...chips.map(({ id }) => ({ value: removeItem(id), group: chipGroup(id) })),
    ...(empty ? [] : [{ value: CLEAR_ITEM }]),
  ];
  const close = () => toMsg(Intent.OpenChanged({ open: null }));
  return DropdownMenu(h, {
    key: "add-menu",
    props: {
      open: state.open?.kind === "add",
      triggerId,
      // Picks apply at once, so the page stays live while the menu is open, as in React Fuse.
      modal: false,
      items: resolved.map(({ id, field, checked }) => ({ value: id, label: field.label, checked })),
    },
    onEmit: {
      RequestedOpen: () => toMsg(Intent.OpenChanged({ open: { kind: "add" } })),
      RequestedClose: close,
      Picked: ({ value }) => toMsg(Intent.BooleanPicked({ fieldId: value, picked: true })),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    },
    view: (menu) =>
      KitToolbar(h, {
        key: "bar",
        props: { items, groups: chips.map(({ id }) => ({ value: chipGroup(id) })) },
        view: (toolbar) => {
          const bar = styled(element ?? h.div, slots.bar(), { "data-slot": "data-table-filter-bar" });
          const named =
            bar.elementAttrs["aria-label"] === undefined
              ? bar.attr("aria-label", label ?? strings.format("filters"))
              : bar;
          const filterLabel = strings.format("filter");
          const trigger = menu
            .trigger({
              element: toolbar.button({
                element: Button(h, {
                  variant: "outline",
                  size: "icon-sm",
                  element: h.button.attr("id", triggerId).class(slots.trigger()),
                }),
                value: TRIGGER_ITEM,
              }),
            })
            .attrs({
              "data-slot": "data-table-filter-trigger",
              "data-empty": empty ? "true" : undefined,
              "aria-label": filterLabel,
            })
            .children(Funnel(h));
          const drawChip = ({ id, field, applied }: (typeof resolved)[number]) => {
            const removeLabel = strings.format("removeFilter", { field: field.label });
            const removed = () => toMsg(Intent.Removed({ fieldId: id }));
            return toolbar
              .group({
                element: h.div
                  .attrs({
                    "data-slot": "data-table-filter-chip",
                    "data-kind": field.kind,
                    "data-field": id,
                    "data-operator": applied?.operator,
                    "aria-label": strings.format("chip", { field: field.label }),
                  })
                  .class(slots.chip()),
                value: chipGroup(id),
              })
              .key(id)
              .children(
                h.span
                  .attr("data-slot", "data-table-filter-subject")
                  .class(slots.subject())
                  .children(
                    field.icon === undefined
                      ? null
                      : h.span.attr("aria-hidden", "true").class("contents").children(field.icon(h)),
                    field.label
                  ),
                toolbar
                  .button({
                    element: Button(h, {
                      variant: "ghost",
                      size: "icon-sm",
                      onPress: removed(),
                      element: h.button.class(slots.segment()),
                    }),
                    value: removeItem(id),
                  })
                  .attrs({ "data-slot": "data-table-filter-remove", "aria-label": removeLabel })
                  // Delete and Backspace on a chip's segment remove the chip, as in React Fuse.
                  .on(
                    "keydown",
                    ({ key }) => (key === "Delete" || key === "Backspace" ? removed() : undefined),
                    {
                      preventDefault: true,
                    }
                  )
                  .children(X(h))
              );
          };
          const clear = empty
            ? null
            : toolbar
                .button({
                  element: Button(h, {
                    variant: "ghost",
                    size: "sm",
                    onPress: toMsg(Intent.Cleared()),
                    element: h.button.class(slots.clear()),
                  }),
                  value: CLEAR_ITEM,
                })
                .attrs({
                  "data-slot": "data-table-filter-clear",
                  "aria-label": strings.format("clearFilters"),
                })
                .children(
                  XCircle(h, { element: h.svg.class(slots.clearIcon()) }),
                  h.span.class(slots.clearLabel()).children(strings.format("clearFilters"))
                );
          const drawFieldRow = ({ id, field, checked }: (typeof resolved)[number]) => {
            // With counts known, a value no row holds counts 0, as React Fuse's facet reader reads it.
            const counts = facets?.[id]?.counts;
            const count = counts === undefined ? undefined : (counts.true ?? 0);
            const face = {
              "data-checked": checked ? "" : undefined,
              "data-unchecked": checked ? undefined : "",
            };
            return menu
              .checkboxItem({
                element: h.div.class(cn(menuItemClass, slots.row())),
                value: id,
                closeOnClick: false,
              })
              .key(id)
              .attrs({ "data-slot": "data-table-filter-field", "data-field": id, "data-toggle": "" })
              .children(
                field.icon === undefined
                  ? null
                  : h.span
                      .attr("aria-hidden", "true")
                      .class("contents text-muted-foreground")
                      .children(field.icon(h)),
                h.span.class("min-w-0 truncate").children(field.label),
                count === undefined
                  ? null
                  : h.span
                      .attrs({ "aria-hidden": "true", "data-slot": "data-table-filter-count" })
                      .class(slots.count())
                      .children(numberFormat(locale).format(count)),
                // The row draws a decorative switch. The row is the one `menuitemcheckbox`, so the
                // switch has no role, focus or handler.
                h.span
                  .attrs({ "aria-hidden": "true", "data-slot": "data-table-filter-toggle-switch", ...face })
                  .class(cn(switchSlots.root(), count === undefined ? "ms-auto" : undefined))
                  .children(h.span.attrs(face).class(switchSlots.thumb()))
              );
          };
          return toolbar.root(named.attr("data-empty", empty ? "true" : undefined)).children(
            BarFocusKeeper(h, {
              view: (keeper) =>
                keeper
                  .root(h.div.attr("data-slot", "data-table-filter-bar-row").class(slots.barRow()))
                  .children(
                    trigger,
                    ChipStrip(h, {
                      view: (strip) =>
                        strip
                          .root(h.div.attr("data-slot", "data-table-filter-chips").class(slots.chips()))
                          .children(chips.map(drawChip)),
                    }),
                    clear,
                    menu.content(
                      { class: cn(menuPopupShellClass, slots.menu()) },
                      h.div
                        .attr("data-slot", "data-table-filter-fields")
                        .class(slots.list())
                        .children(resolved.map(drawFieldRow))
                    )
                  ),
            })
          );
        },
      }),
  });
};
