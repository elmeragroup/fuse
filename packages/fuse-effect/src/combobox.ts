/**
 * Fuse's Combobox for Effect UI: the kit's `Combobox`, an input that filters a list of options as
 * the user types and picks one or more of them, drawn from Fuse's combobox recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component from a Schema factory, as the kit's. `makeCombobox({ value })`
 *   creates the combobox for the values the schema describes, on the kit combobox the kit's
 *   `makeCombobox` creates for that schema, and `Combobox` is `makeCombobox({ value: Schema.String })`.
 *   The consumer owns `open`, `value` and `inputValue` and stores what `RequestedOpen`,
 *   `RequestedClose`, `Picked` and `RequestedInputValue` ask for. `items` lists every option with
 *   its label, and the view draws `combobox.items`, the filtered ones. Each call returns the kit
 *   call's own result, or the `LocaleReader` around it when the locale comes from a provider.
 * - Parts and their `data-slot`: every kit part keeps its name and signature and is drawn from
 *   Fuse's recipe. `inputGroup` is InputGroup's field box, `input-group` with `data-size`, and
 *   `input` its control, `input-group-control`. `trigger` is `combobox-trigger`, `icon` the caret,
 *   `clear` is `combobox-clear`, an `icon-sm` ghost button named by the locale's "Clear selection"
 *   unless the builder has an `aria-label`. `chips` is `combobox-chips` with `data-size`, `chip`
 *   is `combobox-chip` and `chipRemove` is `combobox-chip-remove`. `value` is `combobox-value`.
 *   `popup` is `combobox-content` with `data-external-anchor="false"`, `list` is `combobox-list`,
 *   `item` is `combobox-item`, `itemIndicator` the check's slot, `group` is `combobox-group`,
 *   `groupLabel` is `combobox-label`, `separator` is `combobox-separator` and `empty` is
 *   `combobox-empty`. The positioner carries no `data-slot`, as in React Fuse. `label`, `status`,
 *   `row`, `arrow` and `finalFocus` are the kit's own, unstyled.
 * - Composites, which draw several parts at once as React Fuse's parts do: `inputWithButtons` is
 *   `Combobox.Input`, the field box around the input with the caret button and, with `showClear`,
 *   the clear button in its trailing addon, drawn from Fuse's InputGroup: its `Root`, `Control`,
 *   `Addon` and `icon-sm` `Button`. Its `class` is React Fuse's `className` for the field box, and
 *   `invalid` writes the caret's `data-invalid`, as Base UI's Field marks the caret. `triggerWithCaret` is `Combobox.Trigger`, `content` is
 *   `Combobox.Content`, the positioner and the popup, `itemRow` is `Combobox.Item` with its check,
 *   `emptyRow` is `Combobox.Empty` with the locale's "No results.", `chipRow` is `Combobox.Chip`
 *   with its remove button, named "Remove" and the chip's label, and `chipsInput` is
 *   `Combobox.ChipsInput`.
 * - Field and forms: in a `Field`, draw the input as `combobox.input(field.control(h.input))`, as
 *   the kit's Combobox documents. With `name`, `required` or `autoComplete` the kit submits the
 *   selected value from a hidden input, never the input's text, as React Fuse does.
 * - Focus: it stays in the input. The highlighted option is named by `aria-activedescendant`, and
 *   presses on the trigger, the clear button, the chips and the options do not take it.
 * - Pointer: the pointer highlights the option it moves onto. A option the list brings under a
 *   still pointer, as the popup opens, does not take the highlight, as in Base UI. The kit would
 *   move the highlight there, so a guard on the popup holds back those pointer events.
 * - Top layer and placement: the kit's positioner is a manual popover in the top layer, its
 *   browser box reset inline through Fuse's shared positioner, which rounds its place to the device
 *   pixel. It opens on `side` `bottom`, `align` `start`, `sideOffset` 6 and `alignOffset` 0, React
 *   Fuse's `Combobox.Content` defaults, and takes the field box's width.
 * - Locale: `props.locale` filters the items and words the strings. Left out, it is the nearest
 *   `LocaleProvider`'s, as React Fuse passes its provider's locale to Base UI.
 *
 * **Decided differences from React Fuse**
 *
 * - `items` are `{ value, label }` with a value the schema describes, because the kit reads no
 *   options from the page and props hold no functions. React Fuse's Root is generic over any item
 *   and takes `itemToStringLabel`, `itemToStringValue` and `isItemEqualToValue`. There is no
 *   `Combobox.Collection`: the view maps `combobox.items` or `combobox.groups`.
 * - No `defaultValue`, `defaultOpen`, `defaultInputValue`, `onValueChange`, `onOpenChange` or
 *   refs: the consumer's model owns the state. `Picked`, `RequestedOpen`, `RequestedClose` and
 *   `RequestedInputValue` stand for the callbacks.
 * - No `container` and no portal. The kit's positioner is the top-layer element. No external
 *   `anchor` and no `useComboboxAnchor`: the kit anchors the popup to the field box, the input
 *   without one, or the trigger with `inputInPopup`, as Base UI does without an `anchor`, so
 *   `data-external-anchor` is always `false`. With chips, the popup takes the chips input's place
 *   and width, not the chips box's.
 * - The placement options are props of the combobox, not of `content`, because the kit's
 *   `Combobox` owns its `Positioning`.
 * - `size` is an option of the combobox, for its field box and its chips box together, where
 *   React Fuse gives `Combobox.Input` and `Combobox.Chips` one each.
 * - `inputWithButtons` takes no `disabled`: the kit's `disabled` prop disables the input and its
 *   buttons, where React Fuse's `Combobox.Input` also takes its own.
 * - The caret button is out of the Tab order, as the kit's trigger is beside an input, where
 *   React Fuse's caret is a tab stop after the input.
 * - The separator is `role="presentation"`, as Base UI's is, over the kit's `role="separator"`,
 *   which a listbox may not own.
 * - With `name`, `required` or `autoComplete`, the kit wraps the input in a `display: contents`
 *   span beside its hidden input, where Base UI puts its hidden input elsewhere. InputGroup's
 *   recipe and the chips box's read their control as a direct child, so both boxes also take each
 *   state class through the span, and the field box its addon padding too. Under fuse-effect's own
 *   sheet or a Tailwind build that sources fuse-effect, their ring, fills and padding draw as React
 *   Fuse's. React Fuse's prebuilt sheet holds none of those classes, so a page that loads only that
 *   sheet draws a named field box or chips box without them.
 * - The hidden input carries no `data-fuse-control="choice"` mark. React Fuse's `Field.Error` reads
 *   it to word an empty required choice; here the consumer's `Validation` rule words it.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { makeCombobox as makeKitCombobox } from "effect/ui/kit";
import type {
  Combobox as KitStringCombobox,
  ComboboxEvents as KitComboboxEvents,
  ComboboxProps as KitComboboxProps,
} from "effect/ui/kit";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import {
  comboboxChipsVariants,
  comboboxVariants,
} from "@elmeragroup/fuse-core/components/combobox/combobox-variants";
import { comboboxStrings } from "@elmeragroup/fuse-core/components/combobox/intl/index";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { chipRemoveShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/listbox";
import { withinStateFaceControlClass } from "@elmeragroup/fuse-core/styles/state-face";
import { withinFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

import { CaretDown, Check, X } from "./icons";
import { InputGroup } from "./input-group";
import type { InputGroupSize } from "./input-group";
import {
  STATES_THROUGH_FORM_SPAN,
  fieldBoxButton,
  fieldBoxGroup,
  namedByDefault,
  presentational,
} from "./internal/combobox-field-box";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Combobox");

const OverlayExclusionReader = makeOverlayExclusionReader("Combobox");

const slots = comboboxVariants();
const chipSlots = comboboxChipsVariants();

/** React Fuse's `Combobox.Content` placement defaults. */
const PLACEMENT = { side: "bottom", align: "start", sideOffset: 6, alignOffset: 0 } as const;

/** The combobox's positioner: the kit's manual popover, rounded to the device pixel, guarded in a label. */
const POSITIONER: PositionerSettings = {
  popoverBox: true,
  coordinates: "device-pixel",
  labelGuard: true,
};

/**
 * React Fuse's `Combobox.ChipsInput` classes: no box of its own, the 16px text-entry floor, and
 * the within adapters, so only the chips box paints the ring and the face.
 */
const chipsInputClass = cn(
  // oxlint-disable-next-line elmera/no-local-focus-ring -- the native outline is off, and the shared within adapter draws the ring
  "min-w-16 flex-1 border-0 bg-transparent p-0 outline-none",
  "placeholder:text-muted-foreground",
  "text-[length:var(--entry-text,1em)] leading-[inherit] entry-floor:[--entry-text:max(16px,1em)]",
  withinFocusRingControlClass,
  withinStateFaceControlClass
);

/** React Fuse's chip remove button: an inline ghost square inside the chip's corner. */
const chipRemoveClass = cn(
  buttonVariants({ variant: "ghost", size: "icon-inline" }),
  "text-xs border-0 opacity-50 enabled-hover:opacity-100",
  chipRemoveShellClass
);

/** The kit combobox for values of type `V`. */
type KitComboboxOf<V extends string> = ReturnType<typeof makeKitCombobox<V>>;

/** The kit combobox's parts for values of type `V`. */
type KitParts<V extends string> = Component.Headless.Parts<KitComboboxOf<V>>;

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type ComboboxSize = InputGroupSize;

/** What `inputWithButtons` draws in the field box's trailing addon. */
export type ComboboxInputOptions = {
  /**
   * Whether the caret takes the invalid look, written as its `data-invalid`, as Base UI's Field
   * marks the caret of an invalid combobox in React Fuse. The caret carries no `aria-invalid`: the
   * input does. `false` when left out.
   */
  readonly invalid?: boolean | undefined;
  /**
   * Classes for the field box, merged after its recipe, so a conflicting one wins, as React Fuse's
   * `Combobox.Input` takes `className` for its outer InputGroup.
   */
  readonly class?: string | undefined;
  /** Whether the caret button shows. It hides while the clear button shows. `true` when left out. */
  readonly showTrigger?: boolean | undefined;
  /** Whether the clear button shows, while something is selected. `false` when left out. */
  readonly showClear?: boolean | undefined;
  /** The clear button's name. The locale's "Clear selection" when left out. */
  readonly clearLabel?: string | undefined;
  /** The caret button's name. The locale's "Toggle options" when left out. */
  readonly triggerLabel?: string | undefined;
};

/** What `chipRow` draws besides the chip's label. */
export type ComboboxChipOptions<V extends string> = {
  readonly value: V;
  /** Whether the chip draws its remove button. `true` when left out. */
  readonly showRemove?: boolean | undefined;
  /** The remove button's name. The locale's "Remove" and the chip's label when left out. */
  readonly removeLabel?: string | undefined;
};

/** What `content` draws around its body: the popup's classes. */
export type ComboboxContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse combobox gives its `view`: the kit combobox's state and parts drawn from Fuse's
 * recipe, under the kit's names and signatures, and the composites that draw several parts at once
 * as React Fuse's parts do.
 *
 * @template Msg - The message the combobox's view sends.
 * @template V - The values the combobox holds.
 */
export type ComboboxParts<Msg, V extends string = string> = KitParts<V> & {
  /**
   * The consumer's `h.input`, drawn as React Fuse's `Combobox.Input`: the field box around the
   * input, with the caret and the clear button in its trailing addon. It draws the `inputGroup`,
   * `input`, `trigger`, `icon` and `clear` parts, and returns the field box.
   */
  readonly inputWithButtons: <R = never>(
    element: VoidTagBuilder<Msg, R, "input">,
    options?: ComboboxInputOptions
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.button`, drawn as the trigger with the caret after the consumer's children. */
  readonly triggerWithCaret: <R = never>(
    element: TagBuilder<Msg, R, "button">
  ) => TagBuilder<Msg, R, "button">;
  /** The positioner and the popup around `body`. It draws the `positioner` and `popup` parts. */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: ComboboxContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
  /**
   * The consumer's `h.div`, drawn as an option with its label and its check while it is selected.
   * The label is `label`, or the option's label in `items` when left out.
   */
  readonly itemRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    options: { readonly element: TagBuilder<Msg, R, "div">; readonly value: V },
    ...label: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The consumer's `h.div`, drawn as the row shown while no option matches, the locale's words by default. */
  readonly emptyRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...message: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The consumer's `h.div`, drawn as a selected value's chip with its label and its remove button. */
  readonly chipRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    options: ComboboxChipOptions<V> & { readonly element: TagBuilder<Msg, R, "div"> },
    ...label: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The consumer's `h.input`, drawn as the text input after the chips, inside the chips box. */
  readonly chipsInput: <R = never>(
    element: VoidTagBuilder<Msg, R, "input">
  ) => VoidTagBuilder<Msg, R, "input">;
};

/**
 * Options for a Fuse combobox: the kit's, with React Fuse's placement when left out, the field
 * box's `size`, and a `view` over the styled parts.
 *
 * @template V - The values the combobox holds.
 * @template Msg - The message the combobox's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type ComboboxOptions<V extends string, Msg, RV, RF> = View.Child.Options<
  KitComboboxProps<V>,
  KitComboboxEvents<V>,
  NoInfer<Msg>
> & {
  /** Shown if the combobox fails, until its key changes, as the kit's. */
  readonly fallback?: Parameters<typeof KitStringCombobox<Msg, never, RF>>[1]["fallback"];
  /** The field box's and the chips box's size, written as `data-size`. `default` when left out. */
  readonly size?: ComboboxSize | undefined;
  readonly view: (parts: ComboboxParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Creates Fuse's Combobox for the values a string-encoded schema describes, on the kit combobox
 * `makeCombobox` from `effect/ui/kit` creates for the same schema. Create it once at module level,
 * as the kit's: each call creates a new component.
 *
 * @template V - The values the combobox holds.
 * @param options - The schema of the combobox's values.
 * @returns The combobox, a function that returns the kit call's own result.
 */
export const makeCombobox = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const KitCombobox = makeKitCombobox(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, comboboxOptions: ComboboxOptions<V, Msg, RV, RF>) => {
    const { view, size = "default", ...kit } = comboboxOptions;
    const draw = (locale: string) => {
      const strings = new LocalizedStringFormatter(locale, comboboxStrings);
      // A placement passed as `undefined` keeps React Fuse's default too.
      const props: KitComboboxProps<V> = {
        ...kit.props,
        locale,
        side: kit.props.side ?? PLACEMENT.side,
        align: kit.props.align ?? PLACEMENT.align,
        sideOffset: kit.props.sideOffset ?? PLACEMENT.sideOffset,
        alignOffset: kit.props.alignOffset ?? PLACEMENT.alignOffset,
      };
      const labels = new Map<string, string>(
        [...(props.filteredItems ?? []), ...props.items].map((item) => [item.value, item.label])
      );
      return KitCombobox<Msg, RV, RF>(h, {
        ...kit,
        props,
        // Inside a SkeletonReveal's ghost or leaving content the combobox draws no popup: its
        // positioner would lock the page's scroll and hide the content outside it.
        view: (combobox) =>
          OverlayExclusionReader(h, {
            view: ({ excluded }) =>
              Positioner(h, {
                view: (adapter) =>
                  StillPointerGuard(h, {
                    view: (still) => {
                      type Parts = KitParts<V>;
                      const inputGroup: Parts["inputGroup"] = (element) =>
                        combobox.inputGroup(fieldBoxGroup(element, size));
                      const input: Parts["input"] = (element) => combobox.input(InputGroup.Control(element));
                      const trigger: Parts["trigger"] = (element) =>
                        combobox.trigger(
                          styled(element, slots.trigger(), {
                            "data-slot": "combobox-trigger",
                            "data-skeleton-part": "combobox-trigger",
                          })
                        );
                      const icon: Parts["icon"] = (element) => combobox.icon(styled(element, slots.caret()));
                      const clear: Parts["clear"] = View.wrapPart(combobox.clear, (clearOptions) =>
                        combobox.clear({
                          ...clearOptions,
                          element: namedByDefault(
                            fieldBoxButton(
                              h,
                              attributed(clearOptions.element, { "data-slot": "combobox-clear" }),
                              combobox.disabled
                            ),
                            strings.format("clear")
                          ),
                        })
                      );
                      const chips: Parts["chips"] = (element) =>
                        combobox.chips(
                          styled(
                            element,
                            cn(comboboxChipsVariants({ size }).chips(), STATES_THROUGH_FORM_SPAN),
                            {
                              "data-slot": "combobox-chips",
                              "data-size": size,
                            }
                          )
                        );
                      const chip: Parts["chip"] = View.wrapPart(combobox.chip, (chipOptions) =>
                        combobox.chip({
                          ...chipOptions,
                          element: styled(chipOptions.element, chipSlots.chip(), {
                            "data-slot": "combobox-chip",
                          }),
                        })
                      );
                      const chipRemove: Parts["chipRemove"] = View.wrapPart(
                        combobox.chipRemove,
                        (removeOptions) =>
                          combobox.chipRemove({
                            ...removeOptions,
                            element: styled(removeOptions.element, chipRemoveClass, {
                              "data-slot": "combobox-chip-remove",
                              "data-size": "icon-inline",
                              "data-skeleton-part": "button",
                            }),
                          })
                      );
                      const value: Parts["value"] = (element) =>
                        combobox.value(attributed(element, { "data-slot": "combobox-value" }));
                      const backdrop: Parts["backdrop"] = excluded
                        ? excludedLayer
                        : (element) => combobox.backdrop(adapter.popoverBox(element));
                      const positioner: Parts["positioner"] = excluded
                        ? excludedLayer
                        : (element) =>
                            combobox.positioner(
                              styled(adapter.root(element, POSITIONER), overlayPositionerClass)
                            );
                      const popup: Parts["popup"] = (element) =>
                        combobox.popup(
                          styled(still.root(element), slots.content(), {
                            "data-slot": "combobox-content",
                            "data-external-anchor": "false",
                          })
                        );
                      const list: Parts["list"] = (element) =>
                        combobox.list(styled(element, slots.list(), { "data-slot": "combobox-list" }));
                      const item: Parts["item"] = View.wrapPart(combobox.item, (itemOptions) =>
                        combobox.item({
                          ...itemOptions,
                          element: styled(itemOptions.element, slots.item(), {
                            "data-slot": "combobox-item",
                          }),
                        })
                      );
                      const itemIndicator: Parts["itemIndicator"] = View.wrapPart(
                        combobox.itemIndicator,
                        (indicatorOptions) =>
                          combobox.itemIndicator({
                            ...indicatorOptions,
                            element: styled(indicatorOptions.element, slots.itemIndicator()),
                          })
                      );
                      const group: Parts["group"] = View.wrapPart(combobox.group, (groupOptions) =>
                        combobox.group({
                          ...groupOptions,
                          element: attributed(groupOptions.element, { "data-slot": "combobox-group" }),
                        })
                      );
                      const groupLabel: Parts["groupLabel"] = View.wrapPart(
                        combobox.groupLabel,
                        (labelOptions) =>
                          combobox.groupLabel({
                            ...labelOptions,
                            element: styled(labelOptions.element, slots.label(), {
                              "data-slot": "combobox-label",
                            }),
                          })
                      );
                      const separator: Parts["separator"] = (element) =>
                        presentational(
                          combobox.separator(
                            styled(element, slots.separator(), { "data-slot": "combobox-separator" })
                          )
                        );
                      const empty: Parts["empty"] = (element) =>
                        combobox.empty(styled(element, slots.empty(), { "data-slot": "combobox-empty" }));
                      const caret = CaretDown(h, { element: h.svg.class(slots.caret()) });
                      return view({
                        ...combobox,
                        inputGroup,
                        input,
                        trigger,
                        icon,
                        clear,
                        chips,
                        chip,
                        chipRemove,
                        value,
                        backdrop,
                        positioner,
                        popup,
                        list,
                        item,
                        itemIndicator,
                        group,
                        groupLabel,
                        separator,
                        empty,
                        inputWithButtons: (element, inputOptions = {}) => {
                          const {
                            showTrigger = true,
                            showClear = false,
                            clearLabel,
                            triggerLabel,
                          } = inputOptions;
                          return inputGroup(h.div.class(inputOptions.class)).children(
                            input(element),
                            InputGroup.Addon(h.div, { align: "inline-end" }).children(
                              showTrigger
                                ? combobox
                                    .trigger(
                                      fieldBoxButton(
                                        h,
                                        h.button
                                          .attrs({
                                            "data-slot": "input-group-button",
                                            "data-invalid": inputOptions.invalid === true ? "" : undefined,
                                            "aria-label": triggerLabel ?? strings.format("toggle"),
                                          })
                                          .class(cn(slots.inputTrigger(), slots.trigger())),
                                        combobox.disabled
                                      ).attr("data-skeleton-part", "combobox-trigger")
                                    )
                                    .children(caret)
                                : null,
                              showClear
                                ? clear({
                                    element: h.button.attr(
                                      "aria-label",
                                      clearLabel ?? strings.format("clear")
                                    ),
                                  })?.children(X(h, { element: h.svg.class("pointer-events-none") }))
                                : null
                            )
                          );
                        },
                        triggerWithCaret: (element) =>
                          trigger(element).forward((node) =>
                            // The caret follows the consumer's children, as React Fuse's `Combobox.Trigger` draws it.
                            node.children(caret)
                          ),
                        content: (contentOptions, ...body) =>
                          positioner(h.div).children(
                            popup(h.div.class(contentOptions.class)).children(...body)
                          ),
                        itemRow: ({ element, value: itemValue }, ...label) =>
                          item({ element, value: itemValue }).children(
                            ...(label.length === 0 ? [labels.get(itemValue) ?? itemValue] : label),
                            itemIndicator({ element: h.span, value: itemValue })?.children(
                              Check(h, { element: h.svg.class("pointer-events-none") })
                            )
                          ),
                        emptyRow: (element, ...message) =>
                          empty(element).children(
                            ...(message.length === 0 ? [strings.format("empty")] : message)
                          ),
                        chipRow: (
                          { element, value: chipValue, showRemove = true, removeLabel },
                          ...label
                        ) => {
                          const text = labels.get(chipValue) ?? chipValue;
                          return chip({ element, value: chipValue }).children(
                            ...(label.length === 0 ? [text] : label),
                            showRemove
                              ? chipRemove({
                                  element: h.button.attr(
                                    "aria-label",
                                    removeLabel ?? strings.format("removeItem", { item: text })
                                  ),
                                  value: chipValue,
                                }).children(X(h, { element: h.svg.class("pointer-events-none size-3") }))
                              : null
                          );
                        },
                        chipsInput: (element) =>
                          combobox.input(
                            styled(element, chipsInputClass, {
                              "data-slot": "combobox-chip-input",
                              "data-focus-ring-control": "",
                            })
                          ),
                      });
                    },
                  }),
              }),
          }),
      });
    };
    // The strings and the filter need the locale before the kit's call, so a locale from the
    // nearest provider draws the whole combobox inside a `LocaleReader`.
    const locale = kit.props.locale;
    return locale === undefined
      ? LocaleReader(h, { key: kit.key, view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE) })
      : draw(locale);
  };
};

/** Fuse's Combobox for string values: {@link makeCombobox} over `Schema.String`, as the kit's `Combobox`. */
export const Combobox = makeCombobox({ value: Schema.String });
