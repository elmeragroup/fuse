/**
 * Fuse's DateRangePicker for Effect UI: two kit `DateField`s for the ends, the kit's
 * `RangeCalendar` in the kit's `Popover`, drawn from Fuse's picker, popover and calendar recipes
 * inside its own Fuse Field.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. It is built in the kit's style, as the kit's `RangeCalendar` usage
 *   describes a range field: two `DateField`s and a `RangeCalendar` in a `Popover`. The consumer
 *   owns `value`, a `{ start, end }` range or `null`, `open` and `month`, and stores the range of
 *   `Picked`, the `null` of `Cleared`, the request of `RequestedOpen` and `RequestedClose`, and the
 *   `month` of `RequestedMonth`. It returns an overlay exclusion reader around its headless core.
 *   The core draws the Fuse Field and reads the nearest `LocaleProvider` for a locale or today
 *   the props leave out, so a `locale` or `today` that comes or goes keeps the typed ends.
 *   Each end's kit `DateField` is keyed by the locale. Both wrap the picker's view. A different
 *   locale remounts that view, the popup's content included: text not yet committed in an end is
 *   dropped, not read in an order it was not typed in, and so is a range in progress in the
 *   calendar.
 * - Values: the kit's `DateTime`. Every date prop takes any `DateTime`, and `Picked` carries two
 *   `DateTime.Utc` values at midnight UTC, each denoting a civil day, not an instant. Today is
 *   `props.today`, else the provider's, as Fuse's Calendar reads it.
 * - Partial ends: an end typed while the other is empty, out of bounds, unavailable or reversed
 *   stays in the picker's own model and shows in its input, as React Fuse holds a half-filled
 *   range. `Picked` carries one ordered range once both ends are valid: a typed commit that
 *   completes one, a range completed in the calendar, or a preset. While the consumer holds a
 *   range and the ends stop making a valid one, the picker emits `Cleared`, as React Fuse reports
 *   `null`; the ends stay shown over that `null` until the consumer sets a range, the one it held
 *   before too. The typed ends are dropped for good once the consumer sets a range they were not
 *   typed against, also one it took from them, and once it clears a range after it refused their
 *   `Picked`, so a later `null` shows no ends.
 * - Parts: `pickerRoot`, `date-range-picker`, the column around the box, and the field's
 *   `focusWithin`; `group`, `field-group`, the field box, a `group` named by the label and
 *   described by the description and the shown error, with `data-size` and React Fuse's state
 *   attributes; `startInput` and `endInput`, `date-picker-input`, the kit inputs, named "Start
 *   Date" and "End Date" and the label in the locale's words, and described as the box is;
 *   `separator`, `date-range-picker-separator`, the en dash between them, hidden from assistive
 *   technology; `trigger`, `date-picker-trigger`, the kit popover's trigger with the kit's options,
 *   a ghost `icon-sm` button named "Calendar" and the label, with the `CalendarBlank` glyph unless it has children;
 *   `portal`, `positioner` and `popup`, `date-picker-popup`, the kit popover's, drawn as React
 *   Fuse's popover popup and named as the trigger; `calendar`, which takes a view of the
 *   calendar's parts, as Fuse's RangeCalendar draws them, with `root` padded as React Fuse's
 *   picker pads its range calendar, and draws them inside the popup; `pane`,
 *   `presets`, `preset` and `presetInput`, the preset group beside the calendar, as Fuse's
 *   DatePicker draws it; `startTimeField` and `endTimeField`, the time inputs under the calendar.
 * - Format hint: an empty end shows the locale's date format as its `placeholder`, as Fuse's
 *   DateField for Effect UI does, such as `mm/dd/yyyy` in en-US and `pp.kk.vvvv` in fi-FI. A
 *   `placeholder` on the end's builder replaces it. The end is 0.3ch wider while a placeholder
 *   shows, because letters run wider than digits, and narrows to its date once it holds text, as
 *   React Fuse's segments change width with their text.
 * - Frame: the picker draws its own Fuse Field through FieldFrame, as React Fuse's composite draws
 *   its label, description and error: the label's press focuses the start input, and the error
 *   joins each end's message, in React Fuse's words: an end out of bounds or unavailable, and
 *   "Start date must be before end date." on an end before its start. While the consumer marks a
 *   required picker `invalid`, an empty end adds `requiredMessage`, or the locale's message for a
 *   missing value, in its end's place, as React Fuse's Form words an empty required end beside
 *   the other end's message. `errorMessage` replaces them.
 * - Disabled: a disabled fieldset around the picker disables the inputs, the trigger, the calendar
 *   and the presets, also while the popup is open. The core reads the kit's `Fieldset`, as the
 *   kit's `Field` does.
 * - Open and close: the trigger, Enter or Space on it, opens and closes the popup, and
 *   Alt+ArrowDown in the field box opens a closed one, with the reason `"keyboard"`. Opening
 *   focuses the calendar's tab-stop day. A completed range emits `Picked`, then `RequestedClose`
 *   with `"day-press"`. A first day pressed in the calendar is dropped when the popup closes, also
 *   while disabled, or a preset replaces the range, as React Fuse's popup starts each calendar
 *   over. The kit's RangeCalendar keeps that day in its own model and drops it only on its day's
 *   Escape. A key on a child the core composes would remount the consumer's whole view, since the
 *   view runs inside that child. So `calendar` draws a session component of its own inside the
 *   popup, keyed by the open state and the preset revision. It reads the kit calendar's props from
 *   the core and sends its range and month to it with `$.send`, so a new session keeps the
 *   inputs, the trigger and the popup in place.
 *   A close other than a completed range also emits `RequestedMonth` for the start's month when
 *   the calendar has paged away from it, so the popup opens on the range again.
 *   Escape, a press outside the popup and the field box, or focus leaving both
 *   requests a close, as the kit's popover does. Focus or a press moving from the popup to an end
 *   leaves it open, as in React Fuse. The kit's Popover counts only its trigger and popup as
 *   inside, so the field box carries `data-dialog-trigger` with the popup's id, the marker the
 *   kit's dialog tells its triggers by. When the popup closes with focus inside, focus returns to
 *   the trigger.
 * - Presets: a preset's radio is checked while the shown range is its range. Every press on it
 *   emits `Picked` with its range, the checked one's too, and Enter applies it rather than
 *   submitting the form around the picker, as React Fuse's preset does. A preset whose range has
 *   an end out of bounds or unavailable, or ends out of order, applies nothing, so the range and
 *   the typed ends stay. The radios belong to no form, so a form around the picker submits none
 *   of them.
 * - Time: give `startTime` and `endTime` their values and `Committed` handlers, and draw
 *   `startTimeField(h.input)` and `endTimeField(h.input)` under the calendar, where React Fuse draws
 *   its time inputs. Each is Fuse's TimeField, named "Start time" or "End time" and the label. A
 *   time belongs to the form its `form` names, else to the picker's. A time with a `name` submits
 *   from an input the field box keeps, open or closed, since the popup leaves the page while
 *   closed; the TimeField in the popup names none and keeps the form, so a required time checks
 *   that form while the popup is open. While it is closed, the kept input carries `required` in
 *   its place, and a focus the form's check gives it moves to the trigger. The kept input is out of
 *   the tab order and the accessibility tree, as React Fuse's hidden end input is.
 * - Top layer and placement: the kit popover's portal is a manual popover in the top layer, and its
 *   positioner is rounded to the device pixel by the kit. It opens 4px below
 *   the trigger, aligned to its end, as React Fuse's popup does.
 * - Read-only: the inputs keep focus and selection but commit nothing, and the trigger is disabled.
 *   The form skips a read-only input's checks, so the field box keeps one input per end that
 *   carries the end's value, required state and message, as React Fuse's never read-only hidden
 *   inputs do: a read-only picker whose range is reversed, out of bounds, or empty while required
 *   blocks the submit. A focus the check gives
 *   that input moves to its end.
 * - Forms: with `startName` and `endName`, each kit input's hidden input submits its end as
 *   `YYYY-MM-DD`, `""` when empty. An end's message is its input's custom validity, so the form
 *   refuses to submit ends that make no valid range, as React Fuse's native validation does.
 *
 * **Decided differences from React Fuse**
 *
 * - One text input per end instead of segments, as the kit draws a date: one tab stop per end, no
 *   per-unit stepping, and typing the start's last digit does not move on to the end.
 * - An end out of bounds, unavailable or before its start is never emitted: React Fuse reports
 *   that range to `onChange` and shows it invalid. Here the consumer's range stays valid, and the
 *   picker shows the typed ends invalid until they make a valid range.
 * - A typed end shows its message as soon as it commits, on blur or Enter, as Fuse's DateField for
 *   Effect UI does. React Fuse waits for focus to leave the picker.
 * - Each of Fuse's RangeCalendar decided differences in the calendar: a range may span unavailable
 *   days, Home and End go to the week's edges, and a range in progress stays open when focus moves
 *   to a preset, where React Fuse drops it.
 * - Focus returns to the trigger on close, also when the popup opened from an input.
 * - The typed ends are dropped once the consumer's range changes. A consumer that refuses a
 *   `Picked` keeps the range it holds, so the typed ends stay shown. React Fuse drops them.
 * - No `PlainDateTime` or `ZonedDateTime` value kinds, no `granularity`, `hourCycle`,
 *   `hideTimeZone`, `timeZone`, `pageBehavior`, `shouldCloseOnSelect` or `container`, and no
 *   `defaultValue`, `defaultOpen`, `onChange` or `onOpenChange`: the model owns the range and the
 *   open state, a time is a separate `TimeOfDay`, and the popover is in the top layer.
 * - A preset is checked while the range is its range, so two presets on one range are both checked.
 * - `errorMessage` shows only while the picker is invalid, as Fuse's FieldFrame records.
 * - An empty required end's message shows while the consumer marks the picker `invalid`, the
 *   outcome of its own validation, as every Fuse field for Effect UI shows a missing value. React
 *   Fuse's Form shows it after a submit.
 * - Each end is one input as wide as its date, narrower than React Fuse's segment row. At the
 *   dense density and 100% text in the system sans-serif, both filled ends stay on one line in a
 *   field box 222px wide or wider. In that font, at the box's 208px floor, the end wraps under the
 *   start.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import type * as Positioning from "effect/ui/kit/Positioning";
import type * as View from "effect/ui/View";

import { dateInputVariants } from "@elmeragroup/fuse-core/components/date-field/date-input-variants";
import { datePickerVariants } from "@elmeragroup/fuse-core/components/date-picker/date-picker-variants";
import { datePickerStrings } from "@elmeragroup/fuse-core/components/date-picker/intl/index";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { popoverVariants } from "@elmeragroup/fuse-core/components/popover/popover-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { editBuilt, toDay } from "./internal/calendar-grid";
import type { MarkupPart } from "./internal/calendar-grid";
import { dateBoxAttributes, dateValidation, flag, present, timeInputOf } from "./internal/date-entry";
import type { TimeEntry, TimeInputBuilder } from "./internal/date-entry";
import {
  DATE_ENTRY_RING,
  dateEntryInputClass,
  dateHintRoomClass,
  withDateHint,
  withDateWidth,
} from "./internal/date-entry-class";
import { describedByOf, drawTrigger, presetParts, triggerBuilder } from "./internal/date-picker-shell";
import type { PresetParts } from "./internal/date-picker-shell";
import {
  dateRangePickerCore,
  presetValue,
  rangeCalendarSession,
  validRange,
} from "./internal/date-range-picker-core";
import type {
  DateRangePickerCalendarOwner,
  DateRangePickerChangeReason,
  DayRange,
  RangeCoreParts,
  RangeEnds,
} from "./internal/date-range-picker-core";
import { FieldFrame, missingValueMessage } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { excludedPortal, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import type { OnEmit } from "./internal/picker-keys";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { ordered, rangeCalendarView } from "./internal/range-calendar-grid";
import type { RangeCalendarParts } from "./internal/range-calendar-grid";
import { decorativeVoidElement, styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("DateRangePicker");

export type { DateRangePickerChangeReason } from "./internal/date-range-picker-core";

/** A range of days: its ends any `DateTime`, each compared as its calendar day. */
export type DateRangePickerRange = { readonly start: DateTime.DateTime; readonly end: DateTime.DateTime };

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type DateRangePickerSize = "default" | "sm";

/**
 * Props for `DateRangePicker`: the range, the open state, the calendar's month and options, the
 * forms' names, and the popover's placement.
 */
export type DateRangePickerProps = Positioning.PositionerOptions & {
  /** The range, its ends any `DateTime`, or `null` for none. */
  readonly value: DateRangePickerRange | null;
  /** Whether the popup shows. The consumer owns it. */
  readonly open: boolean;
  /** The first month the calendar shows. */
  readonly month: DateTime.DateTime;
  /** How many months the calendar shows. One when left out. */
  readonly months?: number | undefined;
  /** Today. The provider's today when left out. */
  readonly today?: DateTime.DateTime | undefined;
  /** The earliest valid day for either end. */
  readonly min?: DateTime.DateTime | undefined;
  /** The latest valid day for either end. */
  readonly max?: DateTime.DateTime | undefined;
  /** The weekday each calendar row starts on, `0` for Sunday. The locale's when left out. */
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  /** The locale of the inputs, the calendar and the names. The provider's, else `en-US`. */
  readonly locale?: SupportedLocale | undefined;
  readonly disabled?: boolean | undefined;
  /** Whether the ends are read-only: they keep focus but commit nothing, and the trigger is disabled. */
  readonly readOnly?: boolean | undefined;
  /** Whether an end must hold a day for the form to submit. */
  readonly required?: boolean | undefined;
  /** The name the start submits under. */
  readonly startName?: string | undefined;
  /** The name the end submits under. */
  readonly endName?: string | undefined;
  /** The id of the form the hidden inputs belong to, when it is not their ancestor. */
  readonly form?: string | undefined;
};

/**
 * What a Fuse date range picker emits.
 *
 * - `Picked`: one ordered, valid range, from typed ends, the calendar or a preset.
 * - `Cleared`: the ends no longer make a valid range, while the consumer holds one.
 * - `RequestedOpen` and `RequestedClose`: ask for `open` to change, with the reason.
 * - `RequestedMonth`: asks for the calendar to show `month`.
 */
export type DateRangePickerEvents =
  | { readonly _tag: "Picked"; readonly start: DateTime.Utc; readonly end: DateTime.Utc }
  | { readonly _tag: "Cleared" }
  | { readonly _tag: "RequestedOpen"; readonly reason: DateRangePickerChangeReason }
  | { readonly _tag: "RequestedClose"; readonly reason: DateRangePickerChangeReason }
  | { readonly _tag: "RequestedMonth"; readonly month: DateTime.Utc };

type PopoverParts = Pick<RangeCoreParts, "portal" | "positioner" | "popup" | "trigger">;

/**
 * The parts a Fuse date range picker gives its `view`.
 *
 * @template Msg - The message the picker's view sends.
 */
export type DateRangePickerParts<Msg> = PresetParts<Msg, { readonly range: DateRangePickerRange }> &
  PopoverParts & {
    /**
     * The range calendar, drawn inside the popup: `view` gets its parts, as Fuse's RangeCalendar
     * draws them, with `root` padded as React Fuse's picker pads its range calendar. Each popup
     * opens a new calendar, and so does each preset, which drops a first day pressed before.
     */
    readonly calendar: <R = never>(
      view: (calendar: RangeCalendarParts) => View.Content<Msg, R>
    ) => View.Content<Msg, R | DateRangePickerCalendarOwner>;
    /** The column around the field box, `date-range-picker`, and the field's `focusWithin`. */
    readonly pickerRoot: MarkupPart<string>;
    /** The field box, `field-group`, a `group` named by the label. */
    readonly group: MarkupPart<string>;
    /** The start's kit input, named "Start Date" and the label. */
    readonly startInput: <B extends View.PartTarget<"input">>(element: B) => ReturnType<B["attr"]>;
    /** The consumer's `h.span`, drawn as the en dash between the inputs, `date-range-picker-separator`. */
    readonly separator: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
    /** The end's kit input, named "End Date" and the label. */
    readonly endInput: <B extends View.PartTarget<"input">>(element: B) => ReturnType<B["attr"]>;
    /**
     * The kit popover's trigger, `date-picker-trigger`, which takes the kit's options. It is
     * disabled while the picker is disabled or read-only, whatever its own `disabled`.
     */
    readonly trigger: RangeCoreParts["trigger"];
    /** The start's time input under the calendar, for `startTime`, or `null` without it. */
    readonly startTimeField: <R = never>(element: TimeInputBuilder<Msg, R>) => View.Content<Msg, R> | null;
    /** The end's time input under the calendar, for `endTime`, or `null` without it. */
    readonly endTimeField: <R = never>(element: TimeInputBuilder<Msg, R>) => View.Content<Msg, R> | null;
    /** The ends the inputs show: the consumer's range, or the ends typed since. */
    readonly ends: RangeEnds;
    /** Whether the popup is open. */
    readonly open: boolean;
  };

/**
 * Options for a Fuse date range picker.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 */
export type DateRangePickerOptions<Msg, RV> = FieldFrameOptions<Msg> & {
  /** The picker's identity among its parent's pickers. */
  readonly key?: string | undefined;
  readonly props: DateRangePickerProps;
  /** The consumer's messages for the picker's events, as a kit component's `onEmit` takes them. */
  readonly onEmit?: OnEmit<DateRangePickerEvents, Msg>;
  /** Days neither end may be, such as fully booked ones. It gets the day as a midnight-UTC `DateTime.Utc`. */
  readonly isDateUnavailable?: ((date: DateTime.Utc) => boolean) | undefined;
  /** The field box's control size. `default` when left out. */
  readonly size?: DateRangePickerSize | undefined;
  /** Whether the picker is invalid whatever its range. */
  readonly invalid?: boolean | undefined;
  /** The start input's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  /** The start's time of day, in the input `startTimeField` draws. */
  readonly startTime?: TimeEntry<Msg> | undefined;
  /** The end's time of day, in the input `endTimeField` draws. */
  readonly endTime?: TimeEntry<Msg> | undefined;
  readonly view: (parts: DateRangePickerParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

const styles = datePickerVariants({ range: true });
// Each end is as wide as its date, plus `--hint-room` while a placeholder shows, with one pixel for
// the caret, the field inset at the start and the segment inset at the end, so the two dates stay
// together. When the row beside the trigger is too narrow for that width, the start inset shrinks,
// down to the segment inset, before the text clips.
const endInputClass = cn(
  dateEntryInputClass,
  styles.input(),
  dateHintRoomClass,
  "w-[calc(var(--date-width)+var(--hint-room,0px)+var(--field-px,var(--control-px-md))+--spacing(0.5)+1px)] pe-0.5",
  "ps-[clamp(--spacing(0.5),100%-var(--field-inner,var(--control-h-sm))-var(--date-width)-var(--hint-room,0px)---spacing(0.5)-1px,var(--field-px,var(--control-px-md)))]"
);
const popoverSlots = popoverVariants();

/** How the picker's positioner is drawn: inside the kit popover's portal, rounded, guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: false, labelGuard: true };

/** Each end's message, the end's own or its order's, in React Fuse's words, or `null` when valid. */
type EndMessages = { readonly start: string | null; readonly end: string | null };

/**
 * The messages of the shown ends: an end out of bounds or unavailable, and an end before its start.
 *
 * @param ends - The shown ends.
 * @param bounds - The bounds and the unavailable check.
 * @param locale - The locale of the words.
 * @returns Each end's message.
 */
const endMessages = (
  ends: RangeEnds,
  bounds: Parameters<typeof dateValidation>[1],
  locale: SupportedLocale
): EndMessages => {
  const start = dateValidation(ends.start, bounds, locale);
  const own = dateValidation(ends.end, bounds, locale);
  const reversed = ends.start !== null && ends.end !== null && DateTime.isLessThan(ends.end, ends.start);
  return {
    start,
    end:
      own ??
      (reversed ? new LocalizedStringFormatter(locale, datePickerStrings).format("rangeReversed") : null),
  };
};

/** Whether an `errorMessage` draws nothing: none, `null`, `false` or empty text. */
const drawsNothing = (message: View.Input<unknown> | undefined): boolean =>
  message === undefined || message === null || message === false || message === "";

/**
 * The picker's own error: each end's message in order, and the missing value's message for an
 * empty end while the consumer marks a required picker invalid, as React Fuse's Form words an
 * empty required end beside the other end's message.
 *
 * @param ends - The shown ends.
 * @param messages - Each end's message.
 * @param required - The missing value's message, or `null` while no end counts as missing.
 * @returns The messages, one space apart, a message both ends share once.
 */
const endsError = <Msg>(
  ends: RangeEnds,
  messages: EndMessages,
  required: View.Input<Msg> | null
): View.Children<Msg, never> => {
  const pieces: Array<View.Input<Msg>> = [];
  for (const end of ["start", "end"] as const) {
    const own = messages[end];
    const piece = own ?? (required !== null && ends[end] === null ? required : null);
    if (piece !== null && !pieces.includes(piece)) pieces.push(piece);
  }
  // A message drawn as several children, such as text around a link, joins as its children.
  return pieces.flatMap((piece, index) => [...(index === 0 ? [] : [" "]), ...childrenOf(piece)]);
};

/** Whether an input is a list of children. */
const isChildren = <Msg>(input: View.Input<Msg>): input is View.Children<Msg, never> => Array.isArray(input);

/** An input as the children it draws. */
const childrenOf = <Msg>(input: View.Input<Msg>): View.Children<Msg, never> =>
  isChildren(input) ? input : [input];

/** The consumer's range, as midnight-UTC days, or `null`. */
const dayRange = (range: DateRangePickerRange | null): DayRange | null =>
  range === null ? null : { start: toDay(range.start), end: toDay(range.end) };

/**
 * Fuse's DateRangePicker, inside its own Fuse Field.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The props, the messages, the frame's options, `isDateUnavailable`, `size`,
 *   `invalid`, `id`, the times and the `view`.
 * @returns The overlay exclusion reader around the picker and its Field.
 */
export const DateRangePicker = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: DateRangePickerOptions<Msg, RV>
) => {
  const {
    key,
    props,
    onEmit,
    isDateUnavailable,
    size = "default",
    invalid = false,
    id,
    startTime,
    endTime,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
    view,
  } = options;
  const min = props.min === undefined ? null : toDay(props.min);
  const max = props.max === undefined ? null : toDay(props.max);
  const bounds = { min: props.min, max: props.max, isDateUnavailable };
  const value = dayRange(props.value);
  return OverlayExclusionReader(h, {
    key,
    view: ({ excluded }) =>
      dateRangePickerCore<Msg, RV>(h, {
        key: undefined,
        props: {
          ...props,
          value,
          isDateUnavailable,
          month: toDay(props.month),
          today: props.today === undefined ? undefined : toDay(props.today),
          min: min ?? undefined,
          max: max ?? undefined,
          align: props.align ?? "end",
          sideOffset: props.sideOffset ?? 4,
        },
        onEmit,
        view: (core) => {
          const { ends, locale } = core;
          const strings = new LocalizedStringFormatter(locale, datePickerStrings);
          const requiredText: View.Input<Msg> = drawsNothing(requiredMessage)
            ? missingValueMessage(locale, "value")
            : requiredMessage;
          const named = (word: string) => (label === undefined || label === "" ? word : `${word}, ${label}`);
          const name =
            label === undefined || label === ""
              ? strings.format("calendar")
              : `${strings.format("calendar")} ${label}`;
          const messages = endMessages(ends, bounds, locale);
          // Both ends past one bound share one message, which the error shows once.
          const failure = [...new Set([messages.start, messages.end])]
            .filter((message) => message !== null)
            .join(" ");
          const shownInvalid = invalid || failure !== "";
          const missing = invalid && props.required === true;
          const ownError =
            failure === "" ? undefined : endsError(ends, messages, missing ? requiredText : null);
          const filled = ends.start !== null && ends.end !== null;
          return FieldFrame<Msg, RV, "label">(h, {
            heading: "label",
            options: {
              label,
              labelHidden,
              description,
              // An `errorMessage` that draws nothing keeps the range's own messages, as in React Fuse.
              errorMessage: drawsNothing(errorMessage) ? ownError : errorMessage,
              requiredMessage,
              pending,
              success,
            },
            locale,
            state: {
              id,
              invalid: shownInvalid ? true : undefined,
              disabled: props.disabled,
              filled,
              required: props.required,
            },
            view: (frame) => {
              const disabled = frame.disabled;
              const readOnly = props.readOnly === true;
              const inputId = String(frame.label(h.label).elementAttrs.for);
              const described = description !== undefined && description !== null && description !== false;
              const describedBy = describedByOf(h, frame, described);
              const state = { invalid: shownInvalid, disabled, readOnly, required: props.required === true };
              const groupState = { ...dateBoxAttributes(state), "data-open": flag(core.open) };
              const endInput =
                (end: "start" | "end") =>
                <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> => {
                  const field = end === "start" ? core.startField : core.endField;
                  const endInvalid = invalid || messages[end] !== null;
                  // The field marks each member invalid while the picker is; React Fuse marks an end
                  // invalid by its own message, so the end before its start leaves the start valid.
                  const member = editBuilt(
                    frame.member(withDateHint(element, field.pattern, locale)),
                    (built) => {
                      const { "aria-invalid": _, ...attrs } = built.attrs;
                      return { ...built, attrs: endInvalid ? { ...attrs, "aria-invalid": "true" } : attrs };
                    }
                  );
                  return core.validity(
                    field.input(
                      styled(withDateWidth(member, field.pattern), endInputClass, {
                        id: end === "start" ? inputId : `${inputId}-end`,
                        "data-slot": "date-picker-input",
                        "data-size": size,
                        "aria-label": named(strings.format(end === "start" ? "startDate" : "endDate")),
                        ...DATE_ENTRY_RING,
                      })
                    ),
                    messages[end] ?? "",
                    ""
                  );
                };
              // A time belongs to the form it names, else to the picker's.
              const timeForm = (time: TimeEntry<Msg>) => time.props.form ?? props.form;
              const timeField = (end: "start" | "end") => {
                const time = end === "start" ? startTime : endTime;
                return timeInputOf(h, {
                  // The kept input in the field box submits the time, so this one names none. It keeps
                  // the form, so a required time checks the form the picker names while the popup is open.
                  time:
                    time === undefined
                      ? undefined
                      : { ...time, props: { ...time.props, name: undefined, form: timeForm(time) } },
                  label,
                  locale,
                  disabled,
                  readOnly: props.readOnly,
                  size,
                  inBox: false,
                  word: end === "start" ? "startTime" : "endTime",
                  key: end,
                });
              };
              const triggerId = `${inputId}-trigger`;
              // An input in the field box that the form sees but no one else does, as React Fuse's
              // hidden end input: out of the tab order and the accessibility tree, and a focus the
              // form's validation gives it moves on to `focusTo`.
              const standIn = (
                attrs: Readonly<Record<string, string | undefined>>,
                message: string,
                focusTo: string
              ) =>
                core.validity(
                  decorativeVoidElement("input")
                    .attrs(
                      present({
                        type: "text",
                        tabindex: "-1",
                        "aria-hidden": "true",
                        class: dateInputVariants().hiddenInput(),
                        form: props.form,
                        ...attrs,
                      })
                    )
                    .disabled(disabled),
                  message,
                  focusTo
                );
              // The popup and the time inputs in it leave the page while it is closed, so the field box
              // keeps each named time's form value, as the kit's DateFields keep the ends'. While the
              // popup is closed it also stands in for a required time's own check, and hands a focus
              // the check gives it to the trigger.
              const keptTimes = [startTime, endTime].flatMap((time) =>
                time?.props.name === undefined
                  ? []
                  : [
                      standIn(
                        {
                          name: time.props.name,
                          form: timeForm(time),
                          value: time.props.value ?? "",
                          required: time.props.required === true && !core.open && !readOnly ? "" : undefined,
                        },
                        "",
                        triggerId
                      ),
                    ]
              );
              // A read-only input is barred from the form's checks, so while the picker is read-only
              // each end's value, required state and message go on a stand-in, and the form refuses
              // ends that are missing or make no valid range, as React Fuse's never read-only hidden
              // inputs do.
              const readOnlyChecks = readOnly
                ? (["start", "end"] as const).map((end) => {
                    const day = ends[end];
                    return standIn(
                      {
                        value: day === null ? "" : DateTime.formatIsoDateUtc(day),
                        required: props.required === true ? "" : undefined,
                      },
                      messages[end] ?? "",
                      end === "start" ? inputId : `${inputId}-end`
                    );
                  })
                : [];
              const boxInputs = [...keptTimes, ...readOnlyChecks];
              const presets = presetParts<Msg, { readonly range: DateRangePickerRange }>(
                { keys: core.keys, inputId, presetsName: strings.format("presets"), state },
                ({ range }) => {
                  // Each end keeps its role, so a preset whose start is after its end is refused, as a
                  // typed range is.
                  const days = { start: toDay(range.start), end: toDay(range.end) };
                  const checked =
                    ends.start !== null &&
                    ends.end !== null &&
                    DateTime.Equivalence(ends.start, days.start) &&
                    DateTime.Equivalence(ends.end, days.end);
                  const preset = presetValue(days);
                  // A preset whose range the picker would refuse applies nothing, so the range stays.
                  return {
                    value: preset,
                    checked,
                    applies: validRange(days, min, max, isDateUnavailable) ? preset : null,
                  };
                }
              );
              // Inside a SkeletonReveal's ghost or leaving content the picker draws no portal, as Popover.
              return frame.draw(
                Positioner(h, {
                  view: (adapter) =>
                    view({
                      ...presets,
                      calendar: (calendarView) =>
                        rangeCalendarSession(h, {
                          key: core.session,
                          view: (kit) =>
                            rangeCalendarView(h, {
                              // DateRangePicker takes no `fallback` or `onFailure`, so it has no
                              // pair to forward.
                              fallback: undefined,
                              onFailure: undefined,
                              calendar: kit,
                              context: {
                                locale,
                                min,
                                max,
                                isDateUnavailable,
                                value: value === null ? null : ordered(value.start, value.end),
                                inert: readOnly || disabled,
                                rootClass: styles.calendar(),
                                focusTabStop: true,
                              },
                              view: calendarView,
                            }),
                        }),
                      ends,
                      open: core.open,
                      pickerRoot: (element) =>
                        styled(
                          frame.focusWithin(element),
                          datePickerVariants().root(),
                          present({
                            "data-slot": "date-range-picker",
                            ...groupState,
                            "aria-disabled": undefined,
                          })
                        ),
                      group: (element) =>
                        withForward(
                          core.keys.group(
                            styled(
                              element,
                              styles.group({ size }),
                              present({
                                "data-slot": "field-group",
                                "data-size": size,
                                role: "group",
                                // The kit's dialog counts an element with this marker as its
                                // trigger, so focus or a press moving to an end leaves it open.
                                "data-dialog-trigger": core.popupId,
                                "aria-label": label === undefined || label === "" ? undefined : label,
                                "aria-describedby": describedBy,
                                ...groupState,
                              })
                            )
                          ),
                          () => ({ append: boxInputs })
                        ),
                      startInput: endInput("start"),
                      endInput: endInput("end"),
                      separator: (element) =>
                        styled(element.children("–"), styles.separator(), {
                          "data-slot": "date-range-picker-separator",
                          "aria-hidden": "true",
                        }),
                      trigger: ({ element, disabled: triggerDisabled, ...hover }) =>
                        drawTrigger(
                          core.trigger({
                            ...hover,
                            element: triggerBuilder(element, {
                              triggerId,
                              name,
                              description: describedBy,
                            }),
                            disabled: disabled || readOnly || triggerDisabled === true,
                          }),
                          readOnly
                        ),
                      portal: excluded ? excludedPortal : core.portal,
                      positioner: (element) =>
                        core.positioner(styled(adapter.root(element, POSITIONER), overlayPositionerClass)),
                      popup: (element) =>
                        core.popup(
                          styled(element, cn(popoverSlots.content(), styles.popup()), {
                            "data-slot": "date-picker-popup",
                            "aria-label": name,
                          })
                        ),
                      startTimeField: (element) => timeField("start")(element.class(styles.timeInput())),
                      endTimeField: (element) => timeField("end")(element.class(styles.timeInput())),
                    }),
                })
              );
            },
          });
        },
      }),
  });
};
