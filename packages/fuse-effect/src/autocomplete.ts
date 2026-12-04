/**
 * Fuse's Autocomplete for Effect UI: the kit's `Autocomplete`, an input that suggests completions
 * from a list as the user types and keeps whatever text the user enters, drawn from Fuse's
 * autocomplete recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component, the kit's `Autocomplete`, which takes string suggestions and
 *   has no Schema factory, so Fuse's has none either. The consumer owns `open` and `value`, the
 *   text, and stores what `RequestedOpen`, `RequestedClose` and `Updated` ask for. `items` lists
 *   every suggestion with its label, and the view draws `autocomplete.items`, the filtered ones.
 *   Each call returns the kit call's own result, or the `LocaleReader` around it when the locale
 *   comes from a provider.
 * - Parts and their `data-slot`: every kit part keeps its name and signature and is drawn from
 *   Fuse's recipe. `inputGroup` is InputGroup's field box, `input-group` with `data-size`, and
 *   `input` its control, `input-group-control`. `trigger` is `autocomplete-trigger`, `icon` the
 *   caret, `clear` is `autocomplete-clear`, an `icon-sm` ghost button named by the locale's "Clear
 *   text" unless the builder has an `aria-label`. `popup` is `autocomplete-content`, `list` is
 *   `autocomplete-list`, `item` is `autocomplete-item`, `group` is `autocomplete-group`,
 *   `groupLabel` is `autocomplete-label`, `separator` is `autocomplete-separator`, `empty` is
 *   `autocomplete-empty` and `status` is `autocomplete-status`, visually hidden. The positioner
 *   carries no `data-slot`, as in React Fuse. `label`, `value`, `row` and `arrow` are the kit's
 *   own, unstyled.
 * - Composites, which draw several parts at once as React Fuse's parts do: `inputWithButtons` is
 *   `Autocomplete.Input`, the field box around the input, with the caret button under
 *   `showTrigger` and the clear button under `showClear` in its trailing addon, drawn from Fuse's
 *   InputGroup: its `Root`, `Control`, `Addon` and `icon-sm` `Button`. Its `class` is React Fuse's
 *   `className` for the field box, and `invalid` writes the caret's `data-invalid`, as Base UI's
 *   Field marks the caret.
 *   `triggerWithCaret` is `Autocomplete.Trigger`, `content` is `Autocomplete.Content`, the
 *   positioner and the popup, `itemRow` is `Autocomplete.Item` with the suggestion's label, and
 *   `emptyRow` is `Autocomplete.Empty` with the locale's "No results.".
 * - Field and forms: in a `Field`, draw the input as `autocomplete.input(field.control(h.input))`,
 *   as the kit's Autocomplete documents. The input carries `name`, `form` and `required`, so a
 *   form submits the text, as React Fuse's does.
 * - Focus: it stays in the input. The highlighted suggestion is named by
 *   `aria-activedescendant`, and presses on the trigger, the clear button and the suggestions do
 *   not take it.
 * - Pointer: the pointer highlights the suggestion it moves onto. A suggestion the list brings under a
 *   still pointer, as the popup opens, does not take the highlight, as in Base UI. The kit would
 *   move the highlight there, so a guard on the popup holds back those pointer events.
 * - Top layer and placement: the kit's positioner is a manual popover in the top layer, its
 *   browser box reset inline through Fuse's shared positioner, which rounds its place to the device
 *   pixel. It opens on `side` `bottom`, `align` `start`, `sideOffset` 6 and `alignOffset` 0, React
 *   Fuse's `Autocomplete.Content` defaults, and takes the field box's width.
 * - Locale: `props.locale` filters the suggestions and words the strings. Left out, it is the
 *   nearest `LocaleProvider`'s, as React Fuse passes its provider's locale to Base UI.
 *
 * **Decided differences from React Fuse**
 *
 * - `items` are `{ value, label }` strings, because the kit reads no options from the page and
 *   props hold no functions. React Fuse's Root is generic over any item and takes
 *   `itemToStringValue`; an item's `onClick` is the consumer's `Updated` handler here. There is no
 *   `Autocomplete.Collection`: the view maps `autocomplete.items` or `autocomplete.groups`.
 * - No `defaultValue`, `defaultOpen`, `onValueChange`, `onOpenChange` or refs: the consumer's model
 *   owns the state. `Updated`, `RequestedOpen` and `RequestedClose` stand for the callbacks.
 * - No `container` and no portal. The kit's positioner is the top-layer element.
 * - The placement options are props of the autocomplete, not of `content`, because the kit's
 *   `Autocomplete` owns its `Positioning`.
 * - `size` is an option of the autocomplete, for its field box, where React Fuse gives it to
 *   `Autocomplete.Input`. `inputWithButtons` takes no `disabled`: the kit's `disabled` prop
 *   disables the input and its buttons.
 * - The caret button is out of the Tab order, as the kit's trigger is beside an input, where
 *   React Fuse's caret is a tab stop after the input.
 * - The separator is `role="presentation"`, as Base UI's is, over the kit's `role="separator"`,
 *   which a listbox may not own.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Autocomplete as KitAutocomplete } from "effect/ui/kit";
import type {
  AutocompleteEvents as KitAutocompleteEvents,
  AutocompleteProps as KitAutocompleteProps,
} from "effect/ui/kit";
import * as View from "effect/ui/View";

import { autocompleteVariants } from "@elmeragroup/fuse-core/components/autocomplete/autocomplete-variants";
import { autocompleteStrings } from "@elmeragroup/fuse-core/components/autocomplete/intl/index";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { CaretDown, X } from "./icons";
import { InputGroup } from "./input-group";
import type { InputGroupSize } from "./input-group";
import { fieldBoxButton, fieldBoxGroup, namedByDefault, presentational } from "./internal/combobox-field-box";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Autocomplete");

const OverlayExclusionReader = makeOverlayExclusionReader("Autocomplete");

const slots = autocompleteVariants();

/** React Fuse's `Autocomplete.Content` placement defaults. */
const PLACEMENT = { side: "bottom", align: "start", sideOffset: 6, alignOffset: 0 } as const;

/** The autocomplete's positioner: the kit's manual popover, rounded to the device pixel, guarded in a label. */
const POSITIONER: PositionerSettings = {
  popoverBox: true,
  coordinates: "device-pixel",
  labelGuard: true,
};

/** The kit autocomplete's parts. */
type KitParts = Component.Headless.Parts<typeof KitAutocomplete>;

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type AutocompleteSize = InputGroupSize;

/** What `inputWithButtons` draws in the field box's trailing addon. */
export type AutocompleteInputOptions = {
  /**
   * Whether the caret takes the invalid look, written as its `data-invalid`, as Base UI's Field
   * marks the caret of an invalid autocomplete in React Fuse. The caret carries no `aria-invalid`: the
   * input does. `false` when left out.
   */
  readonly invalid?: boolean | undefined;
  /**
   * Classes for the field box, merged after its recipe, so a conflicting one wins, as React Fuse's
   * `Autocomplete.Input` takes `className` for its outer InputGroup.
   */
  readonly class?: string | undefined;
  /** Whether the caret button shows. It hides while the clear button shows. `false` when left out. */
  readonly showTrigger?: boolean | undefined;
  /** Whether the clear button shows, while the input holds text. `false` when left out. */
  readonly showClear?: boolean | undefined;
  /** The clear button's name. The locale's "Clear text" when left out. */
  readonly clearLabel?: string | undefined;
  /** The caret button's name. The locale's "Toggle suggestions" when left out. */
  readonly triggerLabel?: string | undefined;
};

/** What `content` draws around its body: the popup's classes. */
export type AutocompleteContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse autocomplete gives its `view`: the kit autocomplete's state and parts drawn from
 * Fuse's recipe, under the kit's names and signatures, and the composites that draw several parts
 * at once as React Fuse's parts do.
 *
 * @template Msg - The message the autocomplete's view sends.
 */
export type AutocompleteParts<Msg> = KitParts & {
  /**
   * The consumer's `h.input`, drawn as React Fuse's `Autocomplete.Input`: the field box around the
   * input, with the caret and the clear button in its trailing addon when asked for. It draws the
   * `inputGroup`, `input`, `trigger` and `clear` parts, and returns the field box.
   */
  readonly inputWithButtons: <R = never>(
    element: VoidTagBuilder<Msg, R, "input">,
    options?: AutocompleteInputOptions
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.button`, drawn as the trigger with the caret after the consumer's children. */
  readonly triggerWithCaret: <R = never>(
    element: TagBuilder<Msg, R, "button">
  ) => TagBuilder<Msg, R, "button">;
  /** The positioner and the popup around `body`. It draws the `positioner` and `popup` parts. */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: AutocompleteContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
  /**
   * The consumer's `h.div`, drawn as a suggestion. Its content is `label`, or the suggestion's
   * label in `items` when left out.
   */
  readonly itemRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    options: { readonly element: TagBuilder<Msg, R, "div">; readonly value: string },
    ...label: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
  /** The consumer's `h.div`, drawn as the message while no suggestion matches, the locale's words by default. */
  readonly emptyRow: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...message: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div">;
};

/**
 * Options for a Fuse autocomplete: the kit's, with React Fuse's placement when left out, the field
 * box's `size`, and a `view` over the styled parts.
 *
 * @template Msg - The message the autocomplete's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type AutocompleteOptions<Msg, RV, RF> = View.Child.Options<
  KitAutocompleteProps,
  KitAutocompleteEvents,
  NoInfer<Msg>
> & {
  /** Shown if the autocomplete fails, until its key changes, as the kit's. */
  readonly fallback?: Parameters<typeof KitAutocomplete<Msg, never, RF>>[1]["fallback"];
  /** The field box's size, written as `data-size`. `default` when left out. */
  readonly size?: AutocompleteSize | undefined;
  readonly view: (parts: AutocompleteParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Autocomplete drawn on the kit's autocomplete.
 *
 * @template Msg - The message the autocomplete's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `size` and the `view`.
 * @returns The kit autocomplete, or the `LocaleReader` around it.
 */
export const Autocomplete = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: AutocompleteOptions<Msg, RV, RF>
) => {
  const { view, size = "default", ...kit } = options;
  const draw = (locale: string) => {
    const strings = new LocalizedStringFormatter(locale, autocompleteStrings);
    // A placement passed as `undefined` keeps React Fuse's default too.
    const props: KitAutocompleteProps = {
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
    return KitAutocomplete<Msg, RV, RF>(h, {
      ...kit,
      props,
      // Inside a SkeletonReveal's ghost or leaving content the autocomplete draws no popup: its
      // positioner would lock the page's scroll and hide the content outside it.
      view: (autocomplete) =>
        OverlayExclusionReader(h, {
          view: ({ excluded }) =>
            Positioner(h, {
              view: (adapter) =>
                StillPointerGuard(h, {
                  view: (still) => {
                    const inputGroup: KitParts["inputGroup"] = (element) =>
                      autocomplete.inputGroup(fieldBoxGroup(element, size));
                    const input: KitParts["input"] = (element) =>
                      autocomplete.input(InputGroup.Control(element));
                    const trigger: KitParts["trigger"] = (element) =>
                      autocomplete.trigger(
                        styled(element, slots.trigger(), { "data-slot": "autocomplete-trigger" })
                      );
                    const icon: KitParts["icon"] = (element) =>
                      autocomplete.icon(styled(element, slots.caret()));
                    const clear: KitParts["clear"] = View.wrapPart(autocomplete.clear, (clearOptions) =>
                      autocomplete.clear({
                        ...clearOptions,
                        element: namedByDefault(
                          fieldBoxButton(
                            h,
                            attributed(clearOptions.element, { "data-slot": "autocomplete-clear" }),
                            autocomplete.disabled
                          ),
                          strings.format("clear")
                        ),
                      })
                    );
                    const backdrop: KitParts["backdrop"] = excluded
                      ? excludedLayer
                      : (element) => autocomplete.backdrop(adapter.popoverBox(element));
                    const positioner: KitParts["positioner"] = excluded
                      ? excludedLayer
                      : (element) =>
                          autocomplete.positioner(
                            styled(adapter.root(element, POSITIONER), overlayPositionerClass)
                          );
                    const popup: KitParts["popup"] = (element) =>
                      autocomplete.popup(
                        styled(still.root(element), slots.content(), { "data-slot": "autocomplete-content" })
                      );
                    const list: KitParts["list"] = (element) =>
                      autocomplete.list(styled(element, slots.list(), { "data-slot": "autocomplete-list" }));
                    const item: KitParts["item"] = View.wrapPart(autocomplete.item, (itemOptions) =>
                      autocomplete.item({
                        ...itemOptions,
                        element: styled(itemOptions.element, slots.item(), {
                          "data-slot": "autocomplete-item",
                        }),
                      })
                    );
                    const group: KitParts["group"] = View.wrapPart(autocomplete.group, (groupOptions) =>
                      autocomplete.group({
                        ...groupOptions,
                        element: attributed(groupOptions.element, { "data-slot": "autocomplete-group" }),
                      })
                    );
                    const groupLabel: KitParts["groupLabel"] = View.wrapPart(
                      autocomplete.groupLabel,
                      (labelOptions) =>
                        autocomplete.groupLabel({
                          ...labelOptions,
                          element: styled(labelOptions.element, slots.label(), {
                            "data-slot": "autocomplete-label",
                          }),
                        })
                    );
                    const separator: KitParts["separator"] = (element) =>
                      presentational(
                        autocomplete.separator(
                          styled(element, slots.separator(), { "data-slot": "autocomplete-separator" })
                        )
                      );
                    const empty: KitParts["empty"] = (element) =>
                      autocomplete.empty(
                        styled(element, slots.empty(), { "data-slot": "autocomplete-empty" })
                      );
                    const status: KitParts["status"] = (element) =>
                      autocomplete.status(
                        styled(element, slots.status(), { "data-slot": "autocomplete-status" })
                      );
                    const caret = CaretDown(h, { element: h.svg.class(slots.caret()) });
                    return view({
                      ...autocomplete,
                      inputGroup,
                      input,
                      trigger,
                      icon,
                      clear,
                      backdrop,
                      positioner,
                      popup,
                      list,
                      item,
                      group,
                      groupLabel,
                      separator,
                      empty,
                      status,
                      inputWithButtons: (element, inputOptions = {}) => {
                        const {
                          showTrigger = false,
                          showClear = false,
                          clearLabel,
                          triggerLabel,
                        } = inputOptions;
                        const field = inputGroup(h.div.class(inputOptions.class)).children(input(element));
                        return showTrigger || showClear
                          ? field.children(
                              InputGroup.Addon(h.div, { align: "inline-end" }).children(
                                showTrigger
                                  ? autocomplete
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
                                          autocomplete.disabled
                                        )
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
                            )
                          : field;
                      },
                      triggerWithCaret: (element) =>
                        trigger(element).forward((node) =>
                          // The caret follows the consumer's children, as React Fuse's `Autocomplete.Trigger` draws it.
                          node.children(caret)
                        ),
                      content: (contentOptions, ...body) =>
                        positioner(h.div).children(
                          popup(h.div.class(contentOptions.class)).children(...body)
                        ),
                      itemRow: ({ element, value }, ...label) =>
                        item({ element, value }).children(
                          ...(label.length === 0 ? [labels.get(value) ?? value] : label)
                        ),
                      emptyRow: (element, ...message) =>
                        empty(element).children(
                          ...(message.length === 0 ? [strings.format("empty")] : message)
                        ),
                    });
                  },
                }),
            }),
        }),
    });
  };
  // The strings and the filter need the locale before the kit's call, so a locale from the nearest
  // provider draws the whole autocomplete inside a `LocaleReader`.
  const locale = kit.props.locale;
  return locale === undefined
    ? LocaleReader(h, { key: kit.key, view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE) })
    : draw(locale);
};
