/**
 * Fuse's DateField for Effect UI: the kit's `DateField`, its input drawn in Fuse's date field box,
 * inside its own Fuse Field.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose `view` draws the parts. The consumer owns `value`, any
 *   `DateTime` or `null` for an empty field, and stores the `date` of `Committed`, which the kit
 *   emits on blur or Enter when the typed text parses to another day. Empty text commits `null`,
 *   and text that does not parse reverts on blur. The parts also expose the kit's `value`,
 *   `inputValue`, `pattern`, `disabled`, `readOnly` and `required`. The kit writes `pattern` in the
 *   same English letters in every locale, such as `"mm/dd/yyyy"`.
 * - Values: the kit's `DateTime`. `Committed` carries a `DateTime.Utc` at midnight UTC, which
 *   denotes a civil day, not an instant. Read its day with `DateTime.getPartUtc`. A
 *   `DateTime.Zoned` value counts as its calendar day in its own zone.
 * - Parts: `box`, the field box React Fuse's DateField paints, `field-group`, with `data-size` and
 *   the state React Fuse writes on it (`data-invalid="true"`, `data-disabled`, `data-readonly`,
 *   `data-required`, `data-empty`, `aria-disabled`). `input`, `date-field-input`, is the kit's
 *   input inside it, with the segments' tabular figures and the `date-segment` focus-ring marker,
 *   so the box rings while the input has keyboard focus, as it rings for a focused segment. In a
 *   date-only field it also takes the segments' 2px inset. `timeField` draws a time input after
 *   it, see "Time".
 * - Frame: the date field draws its own Fuse Field through Fuse's FieldFrame, as React Fuse's
 *   draws its `FieldFrame`: `label` names the input, `description` and the shown error describe
 *   it, and `pending` and `success` show the spinner and the check in the label row. Without
 *   `label`, name the input with an `aria-label` on its builder. A disabled `FieldSet` around the
 *   field disables it. The call returns the `LocaleReader` around that Field, which reads the
 *   nearest `LocaleProvider`.
 * - Validation: `min`, `max` and `isDateUnavailable` mark a value outside the bounds or on an
 *   unavailable day invalid, with React Fuse's words in the field's locale, such as "Value must be
 *   10/31/2026 or earlier." and "Selected date unavailable.". The bound is written as two-digit
 *   month and day and a four-digit year, as React Fuse's leading zeros write it. `errorMessage`
 *   replaces them, and `invalid` marks the field invalid whatever its value. A required field
 *   that is invalid and empty shows `requiredMessage`, else the locale's message for a missing
 *   value.
 * - Time: React Fuse's DateField edits a time through `granularity`, in segments in the same box.
 *   Here a date with a time composes the kit's `TimeField`: give `time` its value and its
 *   `Committed` handler, and draw `timeField(h.input)` in the box after `input`. The time input is
 *   named "Time, " and the label, as React Fuse names a time segment by its unit and the label.
 *   Beside a time the box draws no inline padding. The date input is as wide as its date and
 *   carries the field inset as its start padding, and the time input runs from it to the box's
 *   end border. For another inset, set `--field-px` on `box`, such as with the class
 *   `[--field-px:--spacing(4)]`.
 * - Format hint: an empty input shows the locale's date format as its `placeholder`, in the letters
 *   React Fuse's empty segments show: `mm/dd/yyyy` in en-US, `dd.mm.åååå` in nb-NO, `åååå-mm-dd`
 *   in sv-SE and `pp.kk.vvvv` in fi-FI. It is the kit's `pattern` with each unit in the locale's
 *   letters, in muted italic as React Fuse's empty segments draw them. A `placeholder` on the
 *   input's builder replaces it.
 * - Locale: `props.locale`, else the nearest provider's, else `en-US`. It decides the text's order
 *   and separators, and the language of the messages. The kit date field is keyed by it: a
 *   `locale` that arrives later and names the locale already in use keeps the input, its focus and
 *   its text. A different one remounts the kit date field and the view inside it, `timeField`
 *   included: text not yet committed in either input is dropped, not read in an order it was not
 *   typed in.
 * - Forms: with `name`, the kit's hidden input submits the date as `YYYY-MM-DD`, `""` when empty.
 *   The message of a value out of bounds or unavailable is the input's custom validity, so the
 *   form refuses to submit it, as React Fuse's native validation does. A read-only input is barred
 *   from the form's checks, so a read-only field submits its value whatever it is.
 *
 * **Decided differences from React Fuse**
 *
 * - One text input instead of segments, as the kit draws it: one tab stop, no per-unit arrow
 *   stepping or typing that moves from unit to unit, and no spinbutton roles. The box is no
 *   `group`: its one input carries the label's name. React Fuse's hidden "Selected Date" note is
 *   absent, since the input's own text is read. Once the user types, the whole format hint goes,
 *   where React Fuse's untouched segments keep their letters.
 * - No `PlainDateTime` or `ZonedDateTime` value kinds, no `granularity`, `hourCycle` on the date,
 *   `hideTimeZone` or `timeZone`: the value is the kit's civil day, and a time is a separate
 *   `TimeOfDay` in its own input.
 * - A value out of bounds or unavailable shows invalid as soon as the model holds it. React Fuse
 *   waits for the user to leave the field; the kit has no draft the consumer sees, and only commits
 *   on blur or Enter.
 * - No `defaultValue`, `onChange` or native form reset: the model owns the value, and `Committed`
 *   stands for `onChange`. React Fuse names the bounds `minValue` and `maxValue`.
 * - `errorMessage` shows only while the field is invalid, as Fuse's FieldFrame records, so React
 *   Fuse's `isErrorMessageAlwaysShown` has no counterpart.
 * - Two framed fields in one view each need a `key`, as two kit Fields do.
 * - Format hint beside a time: the date input keeps its date's width, so the time keeps its room,
 *   where a React Fuse segment is never narrower than its letters. A hint wider than the date's
 *   digits clips there, by up to 4px at 200% text in Times New Roman, Arial and Verdana, and by
 *   15px for `mm/dd/yyyy` in Trebuchet MS. The hint fits in the system sans-serif.
 * - Inset beside a time: a `px-*` class on `box` adds to the date input's start padding. In React
 *   Fuse it replaces the box's inset. Here the date input carries the inset, so the inset can
 *   shrink before the time clips. In a narrow box the start padding shrinks to 2px.
 */
import * as DateTime from "effect/DateTime";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { DateField as KitDateField } from "effect/ui/kit";
import type { DateFieldProps as KitDateFieldProps } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { dateInputVariants } from "@elmeragroup/fuse-core/components/date-field/date-input-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { MarkupPart } from "./internal/calendar-grid";
import { dateBoxAttributes, dateValidation, flag, present, timeInputOf } from "./internal/date-entry";
import type { DateBounds, TimeEntry, TimeInputBuilder } from "./internal/date-entry";
import {
  DATE_ENTRY_RING,
  dateEntryInputClass,
  withDateHint,
  withDateWidth,
} from "./internal/date-entry-class";
import { DateValidity } from "./internal/date-validity";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";

const LocaleReader = makeLocaleReader("DateField");

// Beside a time, the box draws no inline inset and sets `--time-width` to 12ch plus the time
// input's two 2px insets. 12ch covers nb-NO's 12-hour `11:59:59 p.m.`, the longest time, at
// 11.1ch in Times, 11.6ch in Verdana and 12ch in Trebuchet MS. Every `ch` resolves in the input's
// own font. The time input's preferred width is `--time-width` plus two field insets, so it adds
// that, not a native input's 20 characters, to the box's min-content and max-content. A box sized
// to its content, such as in a `fit-content` parent or a grid track at its minimum, then has room
// for the date's full start inset and the same space after a time of `--time-width`. The input
// grows from a 0 basis, so in a row of set width the two insets change nothing. A monospace font
// needs 13ch. In a box sized to its content the extra 1ch uses the field inset left after the
// time, and in a narrower box the time clips by up to 1ch.
const dateTimeBoxClass = cn(
  "px-0 [--time-width:calc(12ch+--spacing(1))]",
  "**:data-[slot=time-field-input]:w-[calc(var(--time-width)+2*var(--field-px,var(--control-px-md)))]"
);

// The date input before the time is as wide as its date, so the two read as one run. Its start
// padding replaces the box's inset. It is the field inset plus 2px while the row has room, and
// shrinks to 2px before the time clips. While it shrinks, it equals the space after a time of
// `--time-width`. It takes no room for the format hint. At 200% text that room would cut off the
// time, so a hint wider than the date's digits clips instead.
const dateBeforeTimeClass = cn(
  dateEntryInputClass,
  "box-content w-(--date-width) min-w-[24px] flex-initial",
  "ps-[clamp(--spacing(0.5),(100%-var(--date-width)-var(--time-width))/2,var(--field-px,var(--control-px-md))+--spacing(0.5))]"
);

export type { DateBounds, TimeEntry } from "./internal/date-entry";

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type DateFieldSize = "default" | "sm";

/** The kit date field's parts. */
type KitParts = Component.Headless.Parts<typeof KitDateField>;

/**
 * The parts a Fuse date field gives its `view`: the kit's, with `input` drawn from Fuse's recipe,
 * and `box` and `timeField`.
 *
 * @template Msg - The message the date field's view sends.
 */
export type DateFieldParts<Msg> = KitParts & {
  /** The field box around the inputs, `field-group`. */
  readonly box: MarkupPart<string>;
  /**
   * The consumer's `h.input`, drawn as Fuse's TimeField for the `time` option, to go after the date
   * input in the box. `null` without `time`.
   */
  readonly timeField: <R = never>(element: TimeInputBuilder<Msg, R>) => View.Content<Msg, R> | null;
};

/** Props for `DateField`: the kit's, with `locale` one of Fuse's. */
export type DateFieldProps = Omit<KitDateFieldProps, "locale"> & {
  /** The locale the date is written and read in. The provider's, else `en-US`, when left out. */
  readonly locale?: SupportedLocale | undefined;
};

/**
 * Options for a Fuse date field: the kit's, the labeled frame's, the bounds, Fuse's `size` and
 * `invalid`, an optional time, and a `view` over the styled parts.
 *
 * @template Msg - The message the date field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type DateFieldOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitDateField<Msg, RV, RF>>[1],
  "props" | "view"
> &
  FieldFrameOptions<Msg> &
  DateBounds & {
    readonly props: DateFieldProps;
    /** The field box's control size, written as the box's `data-size`. `default` when left out. */
    readonly size?: DateFieldSize | undefined;
    /** Whether the field is invalid whatever its value: the box takes the invalid look and the error shows. */
    readonly invalid?: boolean | undefined;
    /** The input's id, which the label points at. Generated when left out. */
    readonly id?: string | undefined;
    /** A time of day the field also edits, in its own input, which `timeField` draws. */
    readonly time?: TimeEntry<Msg> | undefined;
    readonly view: (parts: DateFieldParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  };

/**
 * Fuse's DateField drawn on the kit's date field, inside its own Fuse Field. It returns the
 * `LocaleReader` that draws the Field, in the nearest provider's locale unless `props.locale` names
 * one.
 *
 * @template Msg - The message the date field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the labeled frame's, the bounds, `size`, `invalid`, `id`,
 *   `time` and the `view`.
 * @returns The `LocaleReader` around the Field and the kit date field.
 */
export const DateField = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: DateFieldOptions<Msg, RV, RF>
) => {
  const {
    props,
    size = "default",
    invalid = false,
    id,
    min,
    max,
    isDateUnavailable,
    time,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
    view,
    ...kit
  } = options;
  const draw = (locale: SupportedLocale) => {
    const value = props.value === null ? null : DateTime.removeTime(props.value);
    const failure = dateValidation(value, { min, max, isDateUnavailable }, locale);
    const shownInvalid = invalid || failure !== null;
    return FieldFrame<Msg, RV | RF, "label">(h, {
      heading: "label",
      options: {
        label,
        labelHidden,
        description,
        errorMessage: errorMessage ?? failure ?? undefined,
        requiredMessage,
        pending,
        success,
      },
      locale,
      state: {
        id,
        invalid: shownInvalid ? true : undefined,
        disabled: props.disabled,
        filled: value !== null,
        required: props.required,
      },
      view: (frame) => {
        const disabled = frame.disabled;
        // The field's `disabled` covers a disabled `FieldSet` around it.
        const kitProps: KitDateFieldProps = { ...props, locale, disabled };
        const inputClass = time === undefined ? dateEntryInputClass : dateBeforeTimeClass;
        const boxClass = dateInputVariants({ size }).root({ class: time !== undefined && dateTimeBoxClass });
        return frame.draw(
          DateValidity(h, {
            view: ({ validity }) =>
              KitDateField<Msg, RV, RF>(h, {
                ...kit,
                // Keyed by the locale, so a new locale remounts the field rather than reading its
                // text in another order.
                key: locale,
                props: kitProps,
                view: (field) => {
                  // The message of a value out of bounds or unavailable is the input's custom
                  // validity, so the form refuses the value the field shows invalid.
                  const input: KitParts["input"] = View.wrapPart(
                    field.input,
                    <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> => {
                      const control = frame.control(withDateHint(element, field.pattern, locale));
                      return validity(
                        field.input(
                          styled(
                            time === undefined ? control : withDateWidth(control, field.pattern),
                            inputClass,
                            {
                              "data-slot": "date-field-input",
                              ...DATE_ENTRY_RING,
                            }
                          )
                        ),
                        failure ?? ""
                      );
                    }
                  );
                  const box: MarkupPart<string> = (element) =>
                    styled(
                      element,
                      boxClass,
                      present({
                        "data-slot": "field-group",
                        "data-size": size,
                        ...dateBoxAttributes({
                          invalid: shownInvalid,
                          disabled,
                          readOnly: field.readOnly,
                          required: field.required,
                        }),
                        "data-empty": flag(value === null),
                      })
                    );
                  return view({
                    ...field,
                    input,
                    box,
                    timeField: timeInputOf(h, {
                      time,
                      label,
                      locale,
                      disabled,
                      readOnly: props.readOnly,
                      size,
                      inBox: true,
                    }),
                  });
                },
              }),
          })
        );
      },
    });
  };
  // The messages and the format need the locale before the kit's call. The reader stays outside
  // whether or not `props.locale` is set, so an override that names the locale in use keeps the
  // field and the text typed in it.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE),
  });
};
