/**
 * Fuse's Select for Effect UI: the kit's `Select`, a button that opens a list of options and shows
 * the selected one, drawn from Fuse's select recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component from a Schema factory, as the kit's. `makeSelect({ value })`
 *   creates the select for the values the schema describes, on the kit select the kit's
 *   `makeSelect` creates for that schema, and `Select` is `makeSelect({ value: Schema.String })`.
 *   The consumer owns `open` and `value` and stores what `RequestedOpen`, `RequestedClose` and
 *   `Picked` ask for. `items` lists every option with its label, in the order they are drawn. Each
 *   call draws the kit select inside the locale and exclusion readers.
 * - Parts and their `data-slot`: `trigger` is `select-trigger`, with `data-size` and the
 *   `select-trigger` skeleton part, and `icon` is the caret, with no `data-slot`, as React Fuse's
 *   `Select.Icon`. `triggerWithCaret` draws the trigger at its `size` with the `CaretDown` caret
 *   after the consumer's children, as React Fuse's `Select.Trigger` does. `value` is
 *   `select-value`. `content` draws the positioner and the popup, `select-content` with
 *   `data-align-trigger`, the list inside it, and the list's `select-scroll-up-button` and
 *   `select-scroll-down-button` arrows, while the list can scroll their way. `item` is `select-item`,
 *   `itemText` and `itemIndicator` are the option's text and its check, with no `data-slot`, as in
 *   React Fuse, `group` is `select-group`, `groupLabel` is `select-label` and `separator` is
 *   `select-separator`. The positioner and the list carry no `data-slot`, as in React Fuse. `label`
 *   is the kit's own, unstyled, as the decided differences say. The kit's `backdrop`, `positioner`,
 *   `popup`, `list`, `arrow`, `scrollUpArrow` and `scrollDownArrow` keep their names and
 *   signatures, drawn from Fuse's recipe, so a popup composed from them is placed and drawn as
 *   Fuse's: the backdrop's popover box is reset, and the `arrow`, which React Fuse's Select does
 *   not draw, is the kit's alone. `content` draws the `positioner`, `popup`, `list` and scroll
 *   arrow parts at once. The `trigger`, `icon`, `item`, `itemText` and `itemIndicator` keep the
 *   kit's names and signatures too, so a trigger or an option composed from them is drawn as
 *   Fuse's, at the default size.
 * - Items: `itemRow({ element, value }, ...label)` draws the `item` part with the option's text in
 *   `itemText`, the `label` given or its label in `items`, and the `Check` in `itemIndicator` at
 *   the row's end while the option is selected, as React Fuse's `Select.Item` does around its
 *   children.
 * - Field and forms: in a `Field`, draw the trigger with `field.member` and wrap it and `content`
 *   in `field.focusWithin`, so focus moving into the popup neither touches the field nor drops its
 *   focus, and name the trigger with `label`, as the kit's Select documents. The field's
 *   description and error describe the trigger, and an invalid field marks it `aria-invalid`. With
 *   `name`, `required` or `autoComplete` the kit wraps the trigger in a `display: contents` span
 *   with a hidden input that holds the value, so a form submits it and the kit's `Form` reports it.
 *   `required` is a `Validation` rule under the kit's `Form`, as in Fuse's Form for Effect UI.
 * - Focus: opening moves focus to the selected option. With nothing selected, ArrowDown and ArrowUp
 *   move it to the first and the last option, and a press to the first option while the popup
 *   covers the trigger, and to the popup itself otherwise. Closing returns focus to the trigger,
 *   and Tab in the popup closes it and moves on. PageDown and PageUp page the list while the popup
 *   has focus, as in React Fuse, through core's `pageList`.
 * - Pointer: the pointer highlights the option it moves onto. An option the list brings under a
 *   still pointer, as the popup opens over the trigger or the arrow keys scroll the list, does not
 *   take the highlight, as in Base UI. The kit's select would move the highlight there, so a guard on
 *   the popup holds back those pointer events.
 * - Scroll arrows: the arrows follow the list when its options or its size change while the popup
 *   is open, as in React Fuse, through core's `watchScrollEdges`. The kit decides them only when
 *   the popup opens and when the list scrolls.
 * - Top layer and placement: the kit's positioner is a manual popover in the top layer, so a
 *   transformed or clipping ancestor does not confine the popup. Its box is reset inline, as in
 *   Fuse's Tooltip for Effect UI, and it takes the shared overlay layer class. By default the popup
 *   covers the trigger with the selected option's text over the trigger's value, inside a
 *   transformed ancestor too. It opens beside the trigger with `alignItemWithTrigger: false`, near
 *   the viewport's top or bottom edge, and when opened by touch: on `side` and `align`, `bottom`
 *   and `center`, `sideOffset` 4px from the trigger, React Fuse's defaults. A `sideOffset` passed
 *   as `undefined` keeps the 4px. While the popup covers the trigger, it keeps 10px from the
 *   viewport's top and bottom, as Base UI's does. The kit takes those gaps from the positioner's
 *   margins and reads a margin reset, such as Tailwind's preflight, as none, so the margins are
 *   pinned inline. Beside the trigger, the kit rounds the positioner to the nearest device pixel.
 *   Over the trigger it keeps the exact coordinates, as Base UI's Select does, so the selected
 *   option's text starts exactly at the trigger's value at a fractional place too.
 * - Modality and dismissal: a select is modal unless `modal` is false, as with Base UI. A press
 *   outside, Escape, picking an option, focus leaving and a window resize while the popup covers
 *   the trigger send `RequestedClose` with `outside-press`, `escape-key`, `item-press`, `focus-out`
 *   and `window-resize`. The kit adds a visually hidden dismiss button to a modal popup for
 *   screen readers. It uses the nearest `LocaleProvider`'s "Close" string, or "Close" without a
 *   provider. Pass `props.dismissLabel` to override it.
 * - Labels: the positioner stays where the select is drawn, so in a `<label>` the popup is the
 *   label's descendant, and it cancels a click inside it that no control of its own takes, as Fuse's
 *   Popover for Effect UI does. A press on the trigger released on the option the popup opened
 *   under the pointer makes a click on an ancestor outside the popup, which would activate the
 *   label too, so the guard cancels it as well.
 *
 * **Decided differences from React Fuse**
 *
 * - `items` lists every option with its label, because the kit reads no options from the page. The
 *   value type comes from the schema given to `makeSelect`, where React Fuse's `Select.Root` is
 *   generic over its value and takes `itemToStringLabel` and `isItemEqualToValue`.
 * - No `defaultValue`, `defaultOpen`, `onValueChange`, `onOpenChange`, `actionsRef` or `inputRef`:
 *   the consumer's model owns `open` and `value`. `Picked` stands for `onValueChange`,
 *   `RequestedOpen` and `RequestedClose` for `onOpenChange`, and `Settled` for
 *   `onOpenChangeComplete`.
 * - No `container` and no portal. The kit's positioner is the top-layer element, so the popup takes
 *   its theme from its own ancestors, and a select inside a `<form>` belongs to it.
 * - The placement options are props of the select, not of `content`, because the kit's `Select`
 *   owns its `Positioning`. `sideOffset` and `alignOffset` take numbers only. React Fuse documents
 *   that its aligned popup lands off by a transformed ancestor's offset; the kit's does not.
 * - No `onScroll` or `onScrollEnd` on `content`: the list is drawn by `content`, and the kit has
 *   no scroll event.
 * - Scroll arrows: to make the kit decide the arrows again, the watch dispatches a `scroll` event
 *   on the list. The event itself moves nothing. The kit's listener may scroll the list of a
 *   popup that is growing over its trigger, and the watch scrolls a focused option clear of an
 *   arrow that comes over it. The watch sees an arrow as it shows only inside the list, where
 *   `content` draws it. For an arrow composed beside the list, the watch scrolls the focused
 *   option clear only at the list's next change. A consumer's `scroll` listener on a composed
 *   `list` part hears that event, where React Fuse keeps it from `onScroll`. Fuse cannot filter
 *   it here, because the kit's own listener needs the event on the list.
 * - React Fuse's `Select.Trigger` and `Select.Item` are `triggerWithCaret` and `itemRow` here,
 *   because the kit's `trigger` and `item` keep their names and signatures and draw only
 *   themselves. `triggerWithCaret` takes the trigger's `size`; the kit-named `trigger` takes the
 *   kit's builder only and draws the default size. Its caret is the svg itself, as React Fuse's
 *   `Select.Icon` renders it, where the kit's `icon` is a `<span>` that holds one.
 * - `label` is the kit's part, a `<div>` that names the trigger, left unstyled and without a
 *   `data-slot`. React Fuse's Select styles no label of its own: its `Select.Label` is the group
 *   label, `select-label`, and its `SelectField` draws the visible label as `Field.Label` through
 *   `FieldFrame`.
 * - The separator is `role="presentation"`, as Base UI's is, over the kit's `role="separator"`,
 *   which a listbox may not own.
 * - The hidden input carries no `data-fuse-control="choice"` mark. React Fuse's `Field.Error` reads
 *   it to word an empty required choice; here the consumer's `Validation` rule words it.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { makeSelect as makeKitSelect } from "effect/ui/kit";
import type {
  Select as KitStringSelect,
  SelectEvents as KitSelectEvents,
  SelectProps as KitSelectProps,
} from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import {
  selectContentVariants,
  selectTriggerVariants,
} from "@elmeragroup/fuse-core/components/select/select-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { CaretDown, CaretUp, Check } from "./icons";
import { failureBoundary } from "./internal/failure-boundary";
import { ListPageKeys } from "./internal/list-page-keys";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { ScrollEdges } from "./internal/scroll-edges";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Select");

const OverlayExclusionReader = makeOverlayExclusionReader("Select");

const contentSlots = selectContentVariants();
const triggerSlots = selectTriggerVariants();

/** React Fuse's `Select.Content` gap to the trigger for a popup that opens beside it, in px. */
const SIDE_OFFSET = 4;

/**
 * How a select's positioner is drawn beside the trigger: it is the kit's manual popover, rounded to
 * the device pixel, and guarded in a label.
 */
const BESIDE_TRIGGER: PositionerSettings = {
  popoverBox: true,
  labelGuard: true,
};

/**
 * How it is drawn while the popup covers the trigger: the coordinates stay exact, as Base UI's
 * Select writes them, so the selected option's text starts exactly at the trigger's value. The kit
 * keeps the popup the positioner's vertical margins from the viewport's edges, and reads a reset 0
 * as no gap, so the margins are pinned to Base UI's 10px, and a sheet with preflight places it as
 * one without.
 */
const OVER_TRIGGER: PositionerSettings = {
  popoverBox: true,
  labelGuard: true,
  style: "margin-top:10px;margin-bottom:10px",
};

/** The trigger's control size: `default` is the md control size, and `sm` the sm one. */
export type SelectSize = "sm" | "default";

/** The kit select for values of type `V`. */
type KitSelectOf<V extends string> = ReturnType<typeof makeKitSelect<V>>;

/** The parts the kit's select for the values `V` hands its view. */
type KitSelectParts<V extends string> = Component.Headless.Parts<KitSelectOf<V>>;

/** What `triggerWithCaret` takes besides the consumer's builder. */
export type SelectTriggerOptions = {
  /** The trigger's control size, written as `data-size`. `default` when left out. */
  readonly size?: SelectSize | undefined;
};

/** What `content` draws around the options: the popup's classes. */
export type SelectContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse select gives its `view`: the kit select's state and its parts drawn from Fuse's
 * recipe, with `triggerWithCaret`, `itemRow` and `content`, which draw several parts at once, as
 * React Fuse's `Select.Trigger`, `Select.Item` and `Select.Content` do. Every part named after the
 * kit's keeps the kit's signature.
 *
 * @template Msg - The message the select's view sends.
 * @template V - The values the select holds.
 */
export type SelectParts<Msg, V extends string = string> = KitSelectParts<V> & {
  /**
   * The consumer's `h.button`, drawn as the trigger with the caret after the consumer's children,
   * at the trigger's `size`, as React Fuse's `Select.Trigger` draws it. It draws the `trigger` part
   * at that size, and the caret in place of the `icon` part. In a flex row beside other controls,
   * give the builder `min-w-0`, so a long value ends in an ellipsis instead of pushing the row
   * wider.
   */
  readonly triggerWithCaret: <R = never>(
    element: TagBuilder<Msg, R, "button">,
    options?: SelectTriggerOptions
  ) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.span`, drawn as the selected option's label, or the placeholder. Text too
   * long for the trigger ends in an ellipsis. A value with element children, such as an icon beside
   * the label, lays them out in a row, centered and 6px apart. That row clips its text. To end the
   * text in an ellipsis, put it in its own element with `truncate`.
   */
  readonly value: KitSelectParts<V>["value"];
  /**
   * The consumer's `h.div`, drawn as an option with its label and its check while it is selected,
   * as React Fuse's `Select.Item` draws it. The label is `label`, or the option's label in `items`
   * when left out. It draws the `item`, `itemText` and `itemIndicator` parts. A long label wraps
   * inside the row. An element with content beside it, such as a dial code or an icon in a
   * wrapper, shrinks once the label wraps, so give it `shrink-0`. An empty element, such as a color
   * dot or an `<img>`, keeps its size, and so does an `<svg>`. A Fuse part beside the label other
   * than `Span` or `Text`, such as a `Badge`, breaks only between words.
   */
  readonly itemRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    options: { readonly element: TagBuilder<Msg, R, "div">; readonly value: V },
    ...label: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The consumer's `h.div`, drawn around related options. `group` names the group for its label. */
  readonly group: KitSelectParts<V>["group"];
  /** The consumer's `h.div`, drawn as the label that names the options of the `group` it sits in. */
  readonly groupLabel: KitSelectParts<V>["groupLabel"];
  /** The consumer's `h.div`, drawn as a line between groups of options. */
  readonly separator: KitSelectParts<V>["separator"];
  /**
   * The positioner, the popup and the list around `body`, with a scroll arrow at each end of the
   * list. It draws the `positioner`, `popup`, `list`, `scrollUpArrow` and `scrollDownArrow` parts.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: SelectContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
};

/**
 * Options for a Fuse select: the kit's, with React Fuse's placement when left out, and a `view`
 * over the styled parts.
 *
 * @template V - The values the select holds.
 * @template Msg - The message the select's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type SelectOptions<V extends string, Msg, RV, RF> = View.Child.Options<
  KitSelectProps<V>,
  KitSelectEvents<V>,
  NoInfer<Msg>
> & {
  /** Shown if the select fails, until its key changes, as the kit's. It does not depend on the values. */
  readonly fallback?: Parameters<typeof KitStringSelect<Msg, never, RF>>[1]["fallback"];
  readonly view: (parts: SelectParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Creates Fuse's Select for the values a string-encoded schema describes, on the kit select
 * `makeSelect` from `effect/ui/kit` creates for the same schema. Create it once at module level, as
 * the kit's: each call creates a new component.
 *
 * @template V - The values the select holds.
 * @param options - The schema of the select's values.
 * @returns The select, which draws the kit select inside the locale and exclusion readers.
 */
export const makeSelect = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const KitSelect = makeKitSelect(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, selectOptions: SelectOptions<V, Msg, RV, RF>) => {
    const { view, ...kit } = selectOptions;
    const alignItemWithTrigger = kit.props.alignItemWithTrigger !== false;
    const labels = new Map(kit.props.items.map((item) => [item.value, item.label]));
    const draw = (locale: string, excluded: boolean): ReturnType<typeof KitSelect<Msg, RV, RF>> =>
      KitSelect(h, {
        ...kit,
        props: {
          ...kit.props,
          sideOffset: kit.props.sideOffset ?? SIDE_OFFSET,
          dismissLabel:
            kit.props.dismissLabel ??
            new LocalizedStringFormatter(locale, overlayCloseStrings).format("close"),
        },
        // Inside a SkeletonReveal's ghost or leaving content the select draws no popup, as Dialog.
        view: (select) =>
          Positioner(h, {
            ...failureBoundary(kit),
            view: (adapter) =>
              ListPageKeys(h, {
                ...failureBoundary(kit),
                view: (pages) =>
                  StillPointerGuard(h, {
                    ...failureBoundary(kit),
                    view: (still) =>
                      ScrollEdges(h, {
                        ...failureBoundary(kit),
                        view: (edges) => {
                          type Parts = KitSelectParts<V>;
                          const positioner: Parts["positioner"] = excluded
                            ? excludedLayer
                            : (element) =>
                                select.positioner(
                                  styled(
                                    adapter.root(
                                      element,
                                      select.alignedWithTrigger ? OVER_TRIGGER : BESIDE_TRIGGER
                                    ),
                                    overlayPositionerClass
                                  )
                                );
                          const popup: Parts["popup"] = (element) =>
                            select.popup(
                              styled(still.root(pages.root(element)), contentSlots.content(), {
                                "data-slot": "select-content",
                                "data-align-trigger": alignItemWithTrigger ? "true" : "false",
                              })
                            );
                          // Chromium puts a scroller with no tabbable descendant in the Tab order, as in
                          // React Fuse, so the list leaves it and Tab leaves the popup.
                          const list: Parts["list"] = (element) =>
                            select.list(styled(edges.root(element), contentSlots.list(), { tabindex: "-1" }));
                          // A consumer may draw the backdrop beside the popup, and it is a popover of its
                          // own, so an excluded select hides it too.
                          const backdrop: Parts["backdrop"] = excluded
                            ? excludedLayer
                            : (element) => select.backdrop(adapter.popoverBox(element));
                          const scrollUpArrow: Parts["scrollUpArrow"] = (options) =>
                            select.scrollUpArrow({
                              ...options,
                              element: styled(
                                options.element,
                                cn(contentSlots.scrollUpArrow(), contentSlots.listScrollUpArrow()),
                                { "data-slot": "select-scroll-up-button" }
                              ),
                            });
                          const scrollDownArrow: Parts["scrollDownArrow"] = (options) =>
                            select.scrollDownArrow({
                              ...options,
                              element: styled(
                                options.element,
                                cn(contentSlots.scrollDownArrow(), contentSlots.listScrollDownArrow()),
                                { "data-slot": "select-scroll-down-button" }
                              ),
                            });
                          // The trigger at a size: `trigger` draws the default, `triggerWithCaret` the one asked for.
                          const sizedTrigger = <B extends View.PartTarget<"button">>(
                            element: B,
                            size: SelectSize
                          ) =>
                            select.trigger(
                              styled(element, selectTriggerVariants({ size }).trigger(), {
                                "data-slot": "select-trigger",
                                "data-size": size,
                                "data-skeleton-part": "select-trigger",
                              })
                            );
                          const trigger: Parts["trigger"] = (element) => sizedTrigger(element, "default");
                          // React Fuse's `Select.Icon` is the caret itself, with no `data-slot`.
                          const icon: Parts["icon"] = (element) =>
                            select.icon(styled(element, triggerSlots.caret()));
                          const item: Parts["item"] = (options) =>
                            select.item({
                              ...options,
                              element: styled(options.element, contentSlots.item(), {
                                "data-slot": "select-item",
                              }),
                            });
                          const itemText: Parts["itemText"] = (element) =>
                            select.itemText(styled(element, contentSlots.itemText()));
                          const itemIndicator: Parts["itemIndicator"] = (options) =>
                            select.itemIndicator({
                              ...options,
                              element: styled(options.element, contentSlots.itemIndicator()),
                            });
                          return view({
                            ...select,
                            backdrop,
                            positioner,
                            popup,
                            list,
                            scrollUpArrow,
                            scrollDownArrow,
                            trigger,
                            icon,
                            item,
                            itemText,
                            itemIndicator,
                            triggerWithCaret: (element, { size = "default" } = {}) =>
                              sizedTrigger(element, size).forward((node) =>
                                // The caret follows the consumer's children, as React Fuse's `Select.Icon` does.
                                // It is the svg itself, as React Fuse renders the icon, so the `icon` part's
                                // span stays out: the kit writes the same `aria-hidden` and `data-popup-open`.
                                node.children(
                                  CaretDown(h, {
                                    element: h.svg.class(triggerSlots.caret()).attrs({
                                      "aria-hidden": "true",
                                      "data-popup-open": select.open ? "" : undefined,
                                    }),
                                  })
                                )
                              ),
                            value: (element) =>
                              select.value(
                                styled(element, triggerSlots.value(), { "data-slot": "select-value" })
                              ),
                            itemRow: ({ element, value }, ...label) =>
                              item({ element, value }).children(
                                itemText(h.div).children(
                                  ...(label.length === 0 ? [labels.get(value) ?? value] : label)
                                ),
                                itemIndicator({ element: h.span, value })?.children(
                                  Check(h, { element: h.svg.class("pointer-events-none") })
                                )
                              ),
                            group: ({ element, group }) =>
                              select.group({
                                element: styled(element, contentSlots.group(), {
                                  "data-slot": "select-group",
                                }),
                                group,
                              }),
                            groupLabel: ({ element, group }) =>
                              select.groupLabel({
                                element: styled(element, contentSlots.label(), {
                                  "data-slot": "select-label",
                                }),
                                group,
                              }),
                            // A listbox owns options and groups only, so the line is presentational, as Base
                            // UI's is; the kit's `role="separator"` fails axe's aria-required-children.
                            separator: (element) =>
                              attributed(
                                select.separator(
                                  styled(element, contentSlots.separator(), {
                                    "data-slot": "select-separator",
                                  })
                                ),
                                { role: "presentation", "aria-orientation": undefined }
                              ),
                            content: (contentOptions, ...body) =>
                              positioner(h.div).children(
                                popup(h.div.class(contentOptions.class)).children(
                                  list(h.div).children(
                                    // The arrows come and go as the list scrolls. Their keys hold the options'
                                    // places among the list's children, so the option with focus is not redrawn.
                                    scrollUpArrow({
                                      element: h.div.key("select-scroll-up-button"),
                                    })?.children(CaretUp(h)),
                                    ...body,
                                    scrollDownArrow({
                                      element: h.div.key("select-scroll-down-button"),
                                    })?.children(CaretDown(h))
                                  )
                                )
                              ),
                          });
                        },
                      }),
                  }),
              }),
          }),
      });
    return LocaleReader(h, {
      key: kit.key,
      view: (reader) =>
        OverlayExclusionReader(h, {
          view: ({ excluded }) => draw(reader.locale ?? DEFAULT_LOCALE, excluded),
        }),
    });
  };
};

/** Fuse's Select for string values: {@link makeSelect} over `Schema.String`, as the kit's `Select`. */
export const Select = makeSelect({ value: Schema.String });
