/**
 * Fuse's PhoneNumberField for Effect UI: a labeled phone number with a country picker, on Fuse's
 * FieldFrame, Fuse's InputGroup, the combobox recipe, and fuse-core's phone editor.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. It is built in the kit's style on a headless component that runs
 *   fuse-core's phone editor, the same module React Fuse's field runs, so every edit, paste, pick,
 *   proposal and caret follows the same rules. The consumer owns `value`, the number in
 *   `outputFormat`, and stores what `Updated` proposes. `countryCode` is controlled when given and
 *   stores what `UpdatedCountry` announces, which follows React Fuse's `onCountryChange` contract.
 *   Without it, the field holds the country and starts in `defaultCountryCode`. The consumer owns
 *   `open`, whether the country popup shows, and stores what `RequestedOpen` and `RequestedClose`
 *   ask for. A new prop reaches the editor after the render that shows it, as React Fuse's effects
 *   run after a commit, so a `countryCode` change proposes its number through `Updated` once.
 *   `UpdatedCountry` comes before the `Updated` of the same proposal. A number proposed with a
 *   country goes out after the render that shows the parent's answer to the country, and not at
 *   all when the parent already holds it, as React Fuse reads the parent's committed value between
 *   `onCountryChange` and `onChange`.
 * - Picker: the kit's `Combobox` with its input in the popup, as React Fuse's Base UI combobox has
 *   its search box in the popup. The trigger is `phone-number-field-country-trigger`, with the
 *   button role, named by its dial code and country, such as "+47 Norway", and described by
 *   `selectCountryLabel`. The popup is `combobox-content`, named by `selectCountryLabel`, with the
 *   search box named by `searchCountriesLabel`, the `combobox-empty` row with
 *   `noCountriesFoundText`, and a `combobox-item` row per country: its flag, dial code and name,
 *   and the check while it is selected. The rows keep catalog order until the first open, then sort
 *   by name in the locale the picker opened in. The search box keeps React Fuse's
 *   `aria-autocomplete="none"` and `aria-haspopup="false"`, written over the kit's, since the list
 *   it filters already shows. The popup anchors to the field box at its start,
 *   6px below it, as wide as the box, as React Fuse's does. The positioner is `width: max-content`,
 *   so it is as wide as the popup the kit places it for. Without it the positioner, the kit's
 *   manual popover, takes the viewport's width, and the kit pushes it against the viewport's edge.
 *   A row under a pointer that has not moved takes no highlight, as in Combobox. A pick focuses the
 *   number input. With one country, the field shows its flag and dial code as
 *   plain context, with the country's name for assistive technology, and draws no picker.
 * - Frame: Fuse's FieldFrame with a `label` heading. `label` names the number input, and
 *   `description` and the shown error describe it. The field box is Fuse's `InputGroup.Root`, with
 *   `role="group"` named as the input is, so the picker's name sits in the field's context. The
 *   picker sits in an `InputGroup.Addon`, and the number input is the group's `InputGroup.Control`,
 *   so a press on the addon outside the trigger focuses the number input.
 * - Forms: a hidden input submits the number in `outputFormat` under `name`, and the number input
 *   submits its display under `${name}-display-value`. Without `name`, neither submits. A
 *   disabled field submits nothing. `required` puts the browser's constraint check on the number
 *   input. A `form` attribute on the `input` builder, or one a `forward` hook on it writes, goes on
 *   the hidden input too, so both post to that form. The country search box belongs to no form, so
 *   an Enter there that picks no country submits nothing.
 * - Number input: the consumer's `input` builder, `h.input` when left out, so `aria-label`,
 *   `placeholder`, `autocomplete`, `enterkeyhint` and handlers such as `blur` go on it. It takes
 *   `inputmode="tel"` unless the builder sets one. `disabled`, or a disabled `FieldSet` around the
 *   field, disables it and the trigger, and an open picker takes no pick. `readOnly` keeps both
 *   focusable and blocks edits, pastes and picks.
 * - Locale: `props.locale`, else the nearest `LocaleProvider`'s, else `en-US`, for the strings and
 *   the country names. Explicit labels win over the locale's. Setting or dropping `props.locale`
 *   keeps the field and its input in place.
 * - Siblings: give two phone fields in one view their own `key`, as two kit components need.
 *
 * **Decided differences from React Fuse**
 *
 * - The number is always controlled: no `defaultValue`, and a native form reset leaves the number as
 *   the model holds it, as Fuse's NumberField for Effect UI records. React Fuse's uncontrolled field
 *   restores its `defaultValue` on reset.
 * - `open` is the consumer's, as on every kit overlay. React Fuse holds the popup's open state.
 * - The trigger's role is `button`, as in React Fuse, written over the kit's `combobox`. Its
 *   `aria-expanded`, `aria-haspopup="dialog"` and `aria-controls` are the kit's. The kit draws no
 *   hidden country input, because the picker has no `name`, where Base UI draws one and detaches it
 *   from the form.
 * - The country rows' names come from `Intl.DisplayNames` for every row the picker offers, as the
 *   kit filters by its items' labels. React Fuse names only the selected country until the first
 *   open.
 * - The group is named by `aria-label` with the label's text, because the kit's Field label carries
 *   no id. React Fuse points `aria-labelledby` at the label. The name is the same.
 * - No `container`: the popup is the kit's manual popover, in the top layer where the field is
 *   drawn. Its positioner stays in the page, hidden and empty, while the popup is closed; the rows
 *   are drawn only while it shows. Base UI draws its portal only while open.
 * - No `onBlur`, `id`, `autoFocus`, `inputMode`, `enterKeyHint`, `autoComplete` or ARIA props:
 *   write them on the `input` builder. `id` is an option, which the Field writes on the input for
 *   its label.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { comboboxVariants } from "@elmeragroup/fuse-core/components/combobox/combobox-variants";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { phoneNumberFieldStrings } from "@elmeragroup/fuse-core/components/phone-number-field/intl/index";
import {
  phoneCountryFaceClass,
  phoneCountryTriggerClass,
  phoneDialCodeClass,
  phoneFlagBoxClass,
  phoneFlagImageClass,
  phoneNumberInputClass,
  phoneRowDialCodeClass,
  phoneRowNameClass,
  phoneSingleCountryClass,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-number-field-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Check, MagnifyingGlass } from "./icons";
import { InputGroup } from "./input-group";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { PhoneNumberFieldCore } from "./internal/phone-number-field-core";
import type { PhoneNumberFieldCoreProps } from "./internal/phone-number-field-core";
import { Positioner } from "./internal/positioner";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { attributed, styled } from "./internal/styled";
import type { VoidTagBuilder } from "./internal/styled";

export {
  PhoneCountryCodeSchema,
  PhoneNumberFieldEvents,
  PhoneNumberFormatSchema,
} from "./internal/phone-number-field-core";

const LocaleReader = makeLocaleReader("PhoneNumberField");

const OverlayExclusionReader = makeOverlayExclusionReader("PhoneNumberField");

const comboboxSlots = comboboxVariants();

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type PhoneNumberFieldSize = "sm" | "default";

/**
 * The props of a Fuse phone field: the number, the country, the picker's `open`, and React Fuse's
 * options of the same names. `locale` is the nearest `LocaleProvider`'s when left out.
 */
export type PhoneNumberFieldProps = Omit<PhoneNumberFieldCoreProps, "locale"> & {
  /** The locale of the strings and the country names. The nearest `LocaleProvider`'s when left out. */
  readonly locale?: string | undefined;
};

/** The core component's call options. */
type CoreOptions<Msg> = Parameters<typeof PhoneNumberFieldCore<Msg>>[1];

/**
 * Options for a Fuse phone field: the props and handlers, the labeled frame's options, and Fuse's
 * layout options.
 *
 * @template Msg - The message the field's handlers send.
 */
export type PhoneNumberFieldOptions<Msg> = FieldFrameOptions<Msg> & {
  /** The field's key, for two fields in one view. */
  readonly key?: string | undefined;
  readonly props: PhoneNumberFieldProps;
  /** Maps `Updated`, `UpdatedCountry`, `RequestedOpen` and `RequestedClose` to the consumer's messages. */
  readonly onEmit: CoreOptions<Msg>["onEmit"];
  /** The field box's control size, written as its `data-size`. `default` when left out. */
  readonly size?: PhoneNumberFieldSize | undefined;
  /** Whether the field is invalid: the field box takes the invalid look, and the error shows. */
  readonly invalid?: boolean | undefined;
  /** The number input's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  /** Extra classes for the field's root. */
  readonly className?: string | undefined;
  /** The consumer's builder for the number input. `h.input` when left out. */
  readonly input?: VoidTagBuilder<Msg, never, "input"> | undefined;
  /** Content at the end of the field box, such as a button that acts on the number. */
  readonly endContent?: View.Input<Msg> | undefined;
  /** Replaces the locale's `selectCountry`: the popup's name and the trigger's description. */
  readonly selectCountryLabel?: string | undefined;
  /** Replaces the locale's `searchCountries`, the search box's name. */
  readonly searchCountriesLabel?: string | undefined;
  /** Replaces the locale's `noCountries`, shown when no country matches. */
  readonly noCountriesFoundText?: string | undefined;
};

/**
 * Draws a decorative packaged flag.
 *
 * @param h - The view helper.
 * @param flagUrl - The flag's URL.
 * @returns The flag.
 */
const flagImage = <Msg>(h: Html.H<Msg>, flagUrl: string | undefined) =>
  h.span.class(phoneFlagBoxClass).children(
    h.img.attrs({
      src: flagUrl,
      alt: "",
      "aria-hidden": "true",
      width: "20",
      height: "15",
      loading: "lazy",
      decoding: "async",
      draggable: "false",
      class: phoneFlagImageClass,
    })
  );

/**
 * Fuse's PhoneNumberField drawn on fuse-core's phone editor and the kit's combobox, inside its own
 * Fuse Field. It returns the `LocaleReader` that draws the Field in the nearest provider's locale,
 * or in `locale` when given.
 *
 * @template Msg - The message the field's handlers send.
 * @param h - The consumer's view helper.
 * @param options - The props, the handlers, the labeled frame's options and the layout options.
 * @returns The `LocaleReader` around the Field and the phone field.
 */
export const PhoneNumberField = <Msg>(h: Html.H<Msg>, options: PhoneNumberFieldOptions<Msg>) => {
  const {
    key,
    props,
    onEmit,
    size = "default",
    invalid = false,
    id,
    className,
    input = h.input,
    endContent,
    label,
  } = options;
  // The reader stays outside whether or not `props.locale` is set, so adding or dropping the
  // override keeps the field and its input.
  return LocaleReader(h, {
    key,
    view: (reader) => {
      const locale = props.locale ?? reader.locale ?? DEFAULT_LOCALE;
      const strings = new LocalizedStringFormatter(locale, phoneNumberFieldStrings);
      const selectCountry = options.selectCountryLabel ?? strings.format("selectCountry");
      const searchCountries = options.searchCountriesLabel ?? strings.format("searchCountries");
      const noCountries = options.noCountriesFoundText ?? strings.format("noCountries");
      // The group takes the name the number input takes.
      const inputLabel = input.elementAttrs["aria-label"];
      const inputLabelledBy = input.elementAttrs["aria-labelledby"];
      const groupName: Readonly<Record<string, string | undefined>> =
        inputLabelledBy !== undefined
          ? { "aria-labelledby": String(inputLabelledBy) }
          : { "aria-label": inputLabel !== undefined ? String(inputLabel) : label };
      return FieldFrame<Msg, never, "label">(h, {
        heading: "label",
        options,
        locale,
        className,
        state: {
          id,
          invalid: invalid ? true : undefined,
          disabled: props.disabled,
          filled: props.value !== "",
          required: props.required,
        },
        view: (frame) =>
          // The frame's `disabled` covers a disabled `FieldSet` around the field, so the editor and
          // the picker read it.
          PhoneNumberFieldCore<Msg>(h, {
            props: { ...props, locale, disabled: frame.disabled },
            onEmit,
            view: (phone) => {
              const off = phone.disabled;
              const face = h.div
                .class(phoneCountryFaceClass)
                .children(
                  flagImage(h, phone.flagUrl(phone.country.code)),
                  h.span.class(phoneDialCodeClass).children(phone.country.dialCode)
                );
              const countryName = phone.countryName(phone.country.code);
              const single = phone.countries.length === 1;
              const addon = InputGroup.Addon(h.div.class("text-foreground"), { align: "inline-start" });
              const trigger = single
                ? addon.children(
                    h.div
                      .class(phoneSingleCountryClass)
                      .children(face, h.span.class("sr-only").children(countryName))
                  )
                : addon.children(
                    h.span.attrs({ id: phone.nameId, class: "sr-only" }).children(
                      strings.format("selectedCountry", {
                        country: countryName,
                        dialCode: phone.country.dialCode,
                      })
                    ),
                    h.span.attrs({ id: phone.descriptionId, class: "sr-only" }).children(selectCountry),
                    phone.picker
                      .trigger(
                        h.button.attrs({
                          "data-slot": "phone-number-field-country-trigger",
                          "aria-labelledby": phone.nameId,
                          "aria-describedby": phone.descriptionId,
                          tabindex: "0",
                          class: phoneCountryTriggerClass(phone.editable),
                        })
                      )
                      // The trigger keeps the button role React Fuse gives it, over the kit's
                      // combobox, and no `aria-readonly`, which that role does not support.
                      .attrs({ role: "button", "aria-readonly": undefined })
                      .disabled(off)
                      .children(face)
                  );
              // Built once here, after every `forward` hook, the consumer's included, so the hidden
              // input below reads the `form` the number input ends up with.
              const numberInput = View.toNode(
                phone
                  .numberInput(
                    // The phone's classes join after the control's and before the consumer's, as React
                    // Fuse's `className` on its InputGroupInput does.
                    InputGroup.Control(attributed(frame.control(input), { "data-skeleton-part": "input" }))
                      .forward((node) =>
                        node.attr("class", cn(phoneNumberInputClass, node.elementAttrs.class))
                      )
                      .forward((node) =>
                        node.elementAttrs.inputmode === undefined ? node.attr("inputmode", "tel") : node
                      )
                  )
                  .disabled(off)
              );
              const group = phone
                .fieldGroup(InputGroup.Root(h.div, { size }))
                .attrs({ ...groupName, "aria-invalid": invalid ? "true" : undefined })
                .children(trigger, numberInput, endContent);
              const search = InputGroup.Root(h.div).children(
                InputGroup.Addon(h.div).children(
                  MagnifyingGlass(h, { element: h.svg.class("size-4 text-muted-foreground") })
                ),
                phone.picker
                  .input(
                    InputGroup.Control(
                      // The search box belongs to no form, so an Enter that picks no country submits
                      // nothing, as React Fuse's search box, portaled out of the form, submits nothing.
                      h.input.attrs({
                        "aria-label": searchCountries,
                        autocomplete: "one-time-code",
                        form: "",
                      })
                    )
                  )
                  // The search box filters a list that already shows, so it keeps React Fuse's
                  // `aria-autocomplete` and `aria-haspopup`, written over the kit's.
                  .attrs({ "aria-autocomplete": "none", "aria-haspopup": "false" })
              );
              // Inside a SkeletonReveal's ghost or leaving content the picker draws no popup, as
              // Dialog.
              const popup = single
                ? null
                : OverlayExclusionReader(h, {
                    view: ({ excluded }) =>
                      excluded
                        ? excludedLayer(h.div)
                        : Positioner(h, {
                            view: (adapter) =>
                              // The guard keeps a row from taking the highlight from a pointer that has
                              // not moved, as Combobox's popup does.
                              StillPointerGuard(h, {
                                view: (still) =>
                                  phone.picker
                                    .positioner(
                                      styled(
                                        adapter.root(h.div, {
                                          popoverBox: true,
                                          coordinates: "device-pixel",
                                          labelGuard: true,
                                          style: "width:max-content",
                                        }),
                                        overlayPositionerClass
                                      )
                                    )
                                    // The popup's rows are drawn while it shows, so a closed field holds no
                                    // row and no flag, as React Fuse's closed popup is not drawn.
                                    .children(
                                      !phone.picker.mounted
                                        ? null
                                        : phone.picker
                                            .popup(
                                              styled(still.root(h.div), comboboxSlots.content(), {
                                                "data-slot": "combobox-content",
                                                "data-external-anchor": "true",
                                                "aria-label": selectCountry,
                                              })
                                            )
                                            .children(
                                              search,
                                              phone.picker
                                                .empty(
                                                  styled(h.div, comboboxSlots.empty(), {
                                                    "data-slot": "combobox-empty",
                                                  })
                                                )
                                                .children(noCountries),
                                              phone.picker
                                                .list(
                                                  styled(h.div, comboboxSlots.list(), {
                                                    "data-slot": "combobox-list",
                                                  })
                                                )
                                                .children(
                                                  ...phone.picker.items.map(({ value, label: name }) =>
                                                    phone.picker
                                                      .item({
                                                        element: styled(h.div, comboboxSlots.item(), {
                                                          "data-slot": "combobox-item",
                                                        }),
                                                        value,
                                                      })
                                                      .children(
                                                        flagImage(h, phone.flagUrl(value)),
                                                        h.span
                                                          .class(phoneRowDialCodeClass)
                                                          .children(phone.dialCode(value)),
                                                        h.span.class(phoneRowNameClass).children(name),
                                                        phone.picker
                                                          .itemIndicator({
                                                            element: h.span.class(
                                                              comboboxSlots.itemIndicator()
                                                            ),
                                                            value,
                                                          })
                                                          ?.children(
                                                            Check(h, {
                                                              element: h.svg.class("pointer-events-none"),
                                                            })
                                                          )
                                                      )
                                                  )
                                                )
                                            )
                                    ),
                              }),
                          }),
                  });
              // The hidden input joins the form the number input names, so both post to the same one.
              const submitted = phone
                .submitted(
                  h.input.attrs({ form: numberInput._tag === "Element" ? numberInput.attrs.form : undefined })
                )
                .disabled(off);
              return frame.draw([group, popup, submitted]);
            },
          }),
      });
    },
  });
};
