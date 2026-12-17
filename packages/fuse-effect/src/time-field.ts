/**
 * Fuse's TimeField for Effect UI: the kit's `TimeField`, its input drawn from Fuse's input recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - React Fuse has no TimeField of its own: its DateField takes a time through `granularity`, in
 *   segments. Here time entry is the kit's `TimeField`, one text input that formats and parses a
 *   `TimeOfDay` such as `"09:30"` for the locale, and a date with a time composes a date field and
 *   this one. The input takes Input's field box, at Input's sizes, with tabular figures so the
 *   digits keep their width as the user types.
 * - Kit shape: a headless component whose `view` draws `input`. The consumer owns `value`, a
 *   `TimeOfDay` or `null` for an empty field, and stores the `time` of `Committed`, which the kit
 *   emits on blur or Enter when the parsed time differs. Text that does not parse reverts on blur.
 *   The parts also expose the kit's `inputValue`, `pattern` (such as `"hh:mm am"`, for a
 *   placeholder), `disabled`, `readOnly` and `required`. It returns the `LocaleReader` around the kit
 *   call, which reads the nearest `LocaleProvider`, so adding or dropping `props.locale` keeps the
 *   input and the text typed in it.
 * - Parts: `input`, `time-field-input`, with `data-size`.
 * - Locale: `props.locale`, else the nearest provider's, else `en-US`. It decides 12-hour or
 *   24-hour text unless `hourCycle` is set.
 * - Field: draw the input with `timeField.input(field.control(h.input))` and pass
 *   `disabled: field.disabled`, as the kit documents. The field's label names it, and an invalid
 *   field marks it `aria-invalid`, which takes the recipe's invalid face.
 * - Forms: with `name`, the kit's hidden input submits the `TimeOfDay`, `""` when empty. A
 *   required field checks the value, not the text, so text that does not parse over an empty
 *   value blocks the submit with the locale's message for a missing value.
 * - In a box: with `inBox`, the input draws no field box of its own and fills a row of the box
 *   drawn around it, as DateField's time input does in its date box. The box rings while the input
 *   has keyboard focus. Its placeholder shows in muted italic, as React Fuse draws an empty segment.
 */
import type * as Html from "effect/ui/html/Html";
import { TimeField as KitTimeField } from "effect/ui/kit";
import type { TimeFieldProps as KitTimeFieldProps } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { InputSize } from "./input";
import { DATE_ENTRY_RING, dateEntryInputClass } from "./internal/date-entry-class";
import { DateValidity } from "./internal/date-validity";
import { missingValueMessage } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";

const LocaleReader = makeLocaleReader("TimeField");

/** Props for `TimeField`: the kit's, with `locale` one of Fuse's. */
export type TimeFieldProps = Omit<KitTimeFieldProps, "locale"> & {
  /** The locale the time is written and read in. The provider's, else `en-US`, when left out. */
  readonly locale?: SupportedLocale | undefined;
};

/** Options for `TimeField`: the kit's options, Fuse's props and `size`, and a `view` over the styled parts. */
export type TimeFieldOptions<Msg, RV, RF> = Omit<Parameters<typeof KitTimeField<Msg, RV, RF>>[1], "props"> & {
  readonly props: TimeFieldProps;
  /** The input's control size, as Input's. `default` when left out. */
  readonly size?: InputSize | undefined;
  /**
   * Whether the input sits in a field box drawn around it, such as DateField's, so it draws no box
   * of its own. `false` when left out.
   */
  readonly inBox?: boolean | undefined;
};

/**
 * Fuse's TimeField drawn on the kit's time field. It returns the `LocaleReader` that draws it, in
 * the nearest provider's locale unless `props.locale` names one.
 *
 * @template Msg - The message the field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, Fuse's props, `size` and the `view`.
 * @returns The `LocaleReader` around the kit time field.
 */
export const TimeField = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: TimeFieldOptions<Msg, RV, RF>
) => {
  const { props, size = "default", inBox = false, view, ...kit } = options;
  // In a box's row the input keeps the 24px target floor when the row is too narrow for it and the
  // date beside it.
  const recipe = inBox
    ? cn(dateEntryInputClass, "min-w-[24px]")
    : cn(inputVariants({ size }), "tabular-nums");
  const attributes = inBox
    ? { "data-slot": "time-field-input", "data-size": size, ...DATE_ENTRY_RING }
    : { "data-slot": "time-field-input", "data-size": size };
  // The native `required` check reads the input's text, which may be text that does not parse over
  // an empty value, so a required time with no value also carries the missing value's message.
  const draw = (locale: SupportedLocale) =>
    DateValidity(h, {
      view: ({ validity }) =>
        KitTimeField<Msg, RV, RF>(h, {
          ...kit,
          props: { ...props, locale },
          view: (field) =>
            view({
              ...field,
              input: View.wrapPart(
                field.input,
                <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> =>
                  validity(
                    field.input(styled(element, recipe, attributes)),
                    props.required === true && props.value === null
                      ? missingValueMessage(locale, "value")
                      : ""
                  )
              ),
            }),
        }),
    });
  // The reader stays outside whether or not `props.locale` is set, so adding or dropping the
  // override keeps the input and the text typed in it.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE),
  });
};
