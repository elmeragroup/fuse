/**
 * What DateField and DatePicker share around the kit's date input: the bounds and unavailable days
 * their value is checked against, with React Fuse's messages, the box's state attributes, and the
 * time input a date with a time composes.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { dateFieldStrings } from "@elmeragroup/fuse-core/components/date-field/intl/index";
import { datePickerStrings } from "@elmeragroup/fuse-core/components/date-picker/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { TimeField } from "../time-field";
import type { TimeFieldOptions, TimeFieldProps } from "../time-field";

/** The days a date value may hold: inclusive bounds, and days the user may not pick. */
export type DateBounds = {
  /** The earliest valid day, any `DateTime`, compared as its calendar day. */
  readonly min?: DateTime.DateTime | undefined;
  /** The latest valid day, any `DateTime`, compared as its calendar day. */
  readonly max?: DateTime.DateTime | undefined;
  /**
   * Days that are not valid, such as fully booked ones. It gets the day as a midnight-UTC
   * `DateTime.Utc`.
   */
  readonly isDateUnavailable?: ((date: DateTime.Utc) => boolean) | undefined;
};

/**
 * A time of day a date field also edits, in an input of its own: the kit `TimeField`'s props,
 * without the ones the date field decides, and its `Committed` handler.
 *
 * @template Msg - The message the date field's view sends.
 */
export type TimeEntry<Msg> = {
  readonly props: Omit<TimeFieldProps, "locale" | "disabled" | "readOnly">;
  readonly onEmit: TimeFieldOptions<Msg, never, never>["onEmit"];
};

/** A day: midnight UTC of any `DateTime`'s calendar day, as the kit normalizes it. */
const toDay = (date: DateTime.DateTime): DateTime.Utc => DateTime.removeTime(date);

/**
 * The message for a value outside its bounds or on an unavailable day, in React Fuse's words, or
 * `null` for a valid value. The bound is written with two-digit month and day and a four-digit year,
 * as React Fuse's date field writes it with its leading zeros.
 *
 * @param value - The value's day, or `null`.
 * @param bounds - The bounds and the unavailable check.
 * @param locale - The locale of the words and the date.
 * @returns The message, or `null`.
 */
export const dateValidation = (
  value: DateTime.Utc | null,
  bounds: DateBounds,
  locale: SupportedLocale
): string | null => {
  if (value === null) return null;
  const strings = new LocalizedStringFormatter(locale, dateFieldStrings);
  const format = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
  const written = (bound: DateTime.DateTime) => format.format(DateTime.toDateUtc(toDay(bound)));
  if (bounds.min !== undefined && DateTime.isLessThan(value, toDay(bounds.min)))
    return strings.format("rangeUnderflow", { minValue: written(bounds.min) });
  if (bounds.max !== undefined && DateTime.isGreaterThan(value, toDay(bounds.max)))
    return strings.format("rangeOverflow", { maxValue: written(bounds.max) });
  return bounds.isDateUnavailable?.(value) === true ? strings.format("unavailableDate") : null;
};

/** The state a date box writes, as React Fuse's date box and picker group write it. */
export type DateBoxState = {
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly required: boolean;
};

/**
 * The attributes a part's own map holds, without the ones it leaves absent.
 *
 * @param attributes - The attributes, `undefined` for an absent one.
 * @returns The present ones.
 */
export const present = (attributes: Readonly<Record<string, string | undefined>>) =>
  Object.fromEntries(
    Object.entries(attributes).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );

/** An attribute that is present and empty while `on`, else absent. */
export const flag = (on: boolean): string | undefined => (on ? "" : undefined);

/**
 * The attributes of a date box's state: `data-invalid="true"`, `data-disabled` with `aria-disabled`,
 * `data-readonly` and `data-required`, each absent while its state is off.
 *
 * @param state - The box's state.
 * @returns The attributes, `undefined` for an absent one.
 */
export const dateBoxAttributes = (state: DateBoxState) => ({
  "data-invalid": state.invalid ? "true" : undefined,
  "data-disabled": flag(state.disabled),
  "aria-disabled": state.disabled ? "true" : undefined,
  "data-readonly": flag(state.readOnly),
  "data-required": flag(state.required),
});

/** The consumer's input builder a time input is drawn on. */
export type TimeInputBuilder<Msg, R> = Html.VoidElement<
  Msg,
  R,
  Html.EventsOf<"input">,
  HTMLInputElement,
  "input"
>;

/** What `timeInputOf` reads from its date field. */
export type TimeInputContext<Msg> = {
  readonly time: TimeEntry<Msg> | undefined;
  /** The date field's label, which follows the time input's word in its name. */
  readonly label: string | undefined;
  readonly locale: SupportedLocale;
  readonly disabled: boolean;
  readonly readOnly: boolean | undefined;
  readonly size: "default" | "sm";
  /** Whether the input sits in the date box rather than in a box of its own. */
  readonly inBox: boolean;
  /** The locale's word that starts the input's name. The word for a time when left out. */
  readonly word?: "time" | "startTime" | "endTime" | undefined;
  /** The time field's key, for a view that draws two. */
  readonly key?: string | undefined;
};

/**
 * The part that draws a date field's time input on the consumer's `h.input`: Fuse's TimeField in
 * the field's locale and state, named by the locale's word for a time and the field's label, as
 * React Fuse names a time segment by its unit and the label. A name on the builder wins.
 *
 * @param h - The consumer's view helper.
 * @param context - The time, the field's label, locale and state, and where the input sits.
 * @returns The part, which draws nothing without a time.
 */
export const timeInputOf =
  <Msg>(h: Html.H<Msg>, context: TimeInputContext<Msg>) =>
  <R = never>(element: TimeInputBuilder<Msg, R>): View.Content<Msg, R> | null => {
    const { time, label, locale, disabled, readOnly, size, inBox } = context;
    if (time === undefined) return null;
    const word = new LocalizedStringFormatter(locale, datePickerStrings).format(context.word ?? "time");
    const name = label === undefined || label === "" ? word : `${word}, ${label}`;
    const named =
      element.elementAttrs["aria-label"] === undefined ? element.attr("aria-label", name) : element;
    return TimeField<Msg, R>(h, {
      key: context.key,
      props: { ...time.props, locale, disabled, readOnly },
      size,
      inBox,
      onEmit: time.onEmit,
      view: (field) => field.input(named),
    });
  };
