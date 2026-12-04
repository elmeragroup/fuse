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
 *   `month` of `RequestedMonth`. It returns its Fuse Field, with the picker inside it, or the
 *   `LocaleReader` around both when the locale or today comes from the nearest `LocaleProvider`.
 * - Values: the kit's `DateTime`. Every date prop takes any `DateTime`, and `Picked` carries two
 *   `DateTime.Utc` values at midnight UTC, each denoting a civil day, not an instant. Today is
 *   `props.today`, else the provider's, as Fuse's Calendar reads it.
 * - Partial ends: an end typed while the other is empty, out of bounds, unavailable or reversed
 *   stays in the picker's own model and shows in its input, as React Fuse holds a half-filled
 *   range. `Picked` carries one ordered range once both ends are valid: a typed commit that
 *   completes one, a range completed in the calendar, or a preset. While the consumer holds a
 *   range and the ends stop making a valid one, the picker emits `Cleared`, as React Fuse reports
 *   `null`; the ends stay shown. The typed ends are dropped once the consumer sets another range.
 * - Parts: `pickerRoot`, `date-range-picker`, the column around the box, and the field's
 *   `focusWithin`; `group`, `field-group`, the field box, a `group` named by the label and
 *   described by the description and the shown error, with `data-size` and React Fuse's state
 *   attributes; `startInput` and `endInput`, `date-picker-input`, the kit inputs, named "Start
 *   Date" and "End Date" and the label in the locale's words, and described as the box is;
 *   `separator`, `date-range-picker-separator`, the en dash between them, hidden from assistive
 *   technology; `trigger`, `date-picker-trigger`, the kit popover's trigger, a ghost `icon-sm`
 *   button named "Calendar" and the label, with the `CalendarBlank` glyph unless it has children;
 *   `portal`, `positioner` and `popup`, `date-picker-popup`, the kit popover's, drawn as React
 *   Fuse's popover popup and named as the trigger; the calendar's parts, as Fuse's RangeCalendar
 *   draws them, with `root` padded as React Fuse's picker pads its range calendar; `pane`,
 *   `presets`, `preset` and `presetInput`, the preset group beside the calendar, as Fuse's
 *   DatePicker draws it; `startTimeField` and `endTimeField`, the time inputs under the calendar.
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
 *   with `"day-press"`. Escape, a press outside the popup and the field box, or focus leaving both
 *   requests a close, as the kit's popover does. Focus or a press moving from the popup to an end
 *   leaves it open, as in React Fuse. The kit's Popover counts only its trigger and popup as
 *   inside, so the field box carries `data-dialog-trigger` with the popup's id, the marker the
 *   kit's dialog tells its triggers by. When the popup closes with focus inside, focus returns to
 *   the trigger.
 * - Presets: a preset's radio is checked while the shown range is its range. Every press on it
 *   emits `Picked` with its range, the checked one's too, and Enter applies it rather than
 *   submitting the form around the picker, as React Fuse's preset does.
 * - Time: give `startTime` and `endTime` their values and `Committed` handlers, and draw
 *   `startTimeField(h.input)` and `endTimeField(h.input)` under the calendar, where React Fuse draws
 *   its time inputs. Each is Fuse's TimeField, named "Start time" or "End time" and the label.
 * - Top layer and placement: the kit popover's portal is a manual popover in the top layer, and its
 *   positioner is rounded to the device pixel through Fuse's positioner adapter. It opens 4px below
 *   the trigger, aligned to its end, as React Fuse's popup does.
 * - Read-only: the inputs keep focus and selection but commit nothing, and the trigger is disabled.
 * - Forms: with `startName` and `endName`, each kit input's hidden input submits its end as
 *   `YYYY-MM-DD`, `""` when empty.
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
 *   `Picked` keeps the range it holds, so the typed ends stay shown, and a consumer that puts back
 *   the exact range the ends were typed against shows them again. React Fuse drops them for good.
 * - No `PlainDateTime` or `ZonedDateTime` value kinds, no `granularity`, `hourCycle`,
 *   `hideTimeZone`, `timeZone`, `pageBehavior`, `shouldCloseOnSelect` or `container`, and no
 *   `defaultValue`, `defaultOpen`, `onChange` or `onOpenChange`: the model owns the range and the
 *   open state, a time is a separate `TimeOfDay`, and the popover is in the top layer.
 * - A preset is checked while the range is its range, so two presets on one range are both checked.
 * - `errorMessage` shows only while the picker is invalid, as Fuse's FieldFrame records.
 * - An empty required end's message shows while the consumer marks the picker `invalid`, the
 *   outcome of its own validation, as every Fuse field for Effect UI shows a missing value. React
 *   Fuse's Form shows it after a submit.
 * - At the dense density both ends fit the field box's 208px floor, so the end never wraps under
 *   the start there. Each end is one input as wide as its date, narrower than React Fuse's segment
 *   row.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as DateTime from "effect/DateTime";
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import type * as Positioning from "effect/ui/kit/Positioning";
import type * as View from "effect/ui/View";

import { datePickerVariants } from "@elmeragroup/fuse-core/components/date-picker/date-picker-variants";
import { datePickerStrings } from "@elmeragroup/fuse-core/components/date-picker/intl/index";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { popoverVariants } from "@elmeragroup/fuse-core/components/popover/popover-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { NO_PROVIDER, editBuilt, toDay, todayFrom } from "./internal/calendar-grid";
import type { TodaySource } from "./internal/calendar-grid";
import { dateBoxAttributes, dateValidation, flag, present, timeInputOf } from "./internal/date-entry";
import type { TimeEntry, TimeInputBuilder } from "./internal/date-entry";
import { DATE_ENTRY_RING, dateEntryInputClass } from "./internal/date-entry-class";
import { describedByOf, drawTrigger, presetParts, triggerBuilder } from "./internal/date-picker-shell";
import type { PresetParts } from "./internal/date-picker-shell";
import { dateRangePickerCore, presetValue } from "./internal/date-range-picker-core";
import type {
  DateRangePickerChangeReason,
  DayRange,
  RangeCoreEvents,
  RangeCoreParts,
  RangeEnds,
} from "./internal/date-range-picker-core";
import { FieldFrame, missingValueMessage } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, LocaleReader } from "./internal/locale-reader";
import type { OnEmit } from "./internal/picker-keys";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { ordered, rangeCalendarView } from "./internal/range-calendar-grid";
import type { RangeCalendarParts } from "./internal/range-calendar-grid";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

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

/** A markup part that takes the consumer's builder of any tag and returns it. */
type MarkupPart = <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;

type PopoverParts = Pick<RangeCoreParts, "portal" | "positioner" | "popup">;

/**
 * The parts a Fuse date range picker gives its `view`.
 *
 * @template Msg - The message the picker's view sends.
 */
export type DateRangePickerParts<Msg> = RangeCalendarParts &
  PresetParts<Msg, { readonly range: DateRangePickerRange }> &
  PopoverParts & {
    /** The column around the field box, `date-range-picker`, and the field's `focusWithin`. */
    readonly pickerRoot: MarkupPart;
    /** The field box, `field-group`, a `group` named by the label. */
    readonly group: MarkupPart;
    /** The start's kit input, named "Start Date" and the label. */
    readonly startInput: <B extends View.PartTarget<"input">>(element: B) => ReturnType<B["attr"]>;
    /** The consumer's `h.span`, drawn as the en dash between the inputs, `date-range-picker-separator`. */
    readonly separator: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
    /** The end's kit input, named "End Date" and the label. */
    readonly endInput: <B extends View.PartTarget<"input">>(element: B) => ReturnType<B["attr"]>;
    /** The kit popover's trigger, `date-picker-trigger`. */
    readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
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
const popoverSlots = popoverVariants();

/** How the picker's positioner is drawn: inside the kit popover's portal, rounded, guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: false, coordinates: "device-pixel", labelGuard: true };

/**
 * The consumer's message for a picker event.
 *
 * @param onEmit - The consumer's `onEmit`.
 * @param event - The event.
 * @returns The consumer's message, or `undefined` when it handles none.
 */
const emitTo = <Msg>(
  onEmit: OnEmit<DateRangePickerEvents, Msg>,
  event: DateRangePickerEvents
): Msg | undefined => {
  if (onEmit === undefined) return undefined;
  if (Predicate.isFunction(onEmit)) return onEmit(event);
  switch (event._tag) {
    case "Picked":
      return onEmit.Picked(event);
    case "Cleared":
      return onEmit.Cleared(event);
    case "RequestedOpen":
      return onEmit.RequestedOpen(event);
    case "RequestedClose":
      return onEmit.RequestedClose(event);
    case "RequestedMonth":
      return onEmit.RequestedMonth(event);
  }
};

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
 * Fuse's DateRangePicker, inside its own Fuse Field. It returns the Field, or the `LocaleReader`
 * that draws it with the nearest provider's locale and today.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The props, the messages, the frame's options, `isDateUnavailable`, `size`,
 *   `invalid`, `id`, the times and the `view`.
 * @returns The Field around the picker, or the `LocaleReader` around both.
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
  const draw = (locale: SupportedLocale, source: TodaySource, frameKey: string | undefined) => {
    const today = toDay(props.today ?? todayFrom(source));
    const min = props.min === undefined ? null : toDay(props.min);
    const max = props.max === undefined ? null : toDay(props.max);
    const bounds = { min: props.min, max: props.max, isDateUnavailable };
    const value = dayRange(props.value);
    const strings = new LocalizedStringFormatter(locale, datePickerStrings);
    const requiredText: View.Input<Msg> = drawsNothing(requiredMessage)
      ? missingValueMessage(locale, "value")
      : requiredMessage;
    const named = (word: string) => (label === undefined || label === "" ? word : `${word}, ${label}`);
    const name =
      label === undefined || label === ""
        ? strings.format("calendar")
        : `${strings.format("calendar")} ${label}`;
    // The core reports the ends it holds; only a whole, valid range reaches the consumer.
    const changed = (ends: RangeEnds) => {
      const messages = endMessages(ends, bounds, locale);
      if (ends.start !== null && ends.end !== null && messages.start === null && messages.end === null)
        return emitTo(onEmit, { _tag: "Picked", start: ends.start, end: ends.end });
      return value === null ? undefined : emitTo(onEmit, { _tag: "Cleared" });
    };
    const coreEmit = (event: RangeCoreEvents): Msg | undefined =>
      event._tag === "Changed" ? changed(event) : emitTo(onEmit, event);
    return dateRangePickerCore<Msg, RV>(h, {
      key: frameKey,
      props: {
        value,
        open: props.open,
        month: toDay(props.month),
        months: props.months,
        today,
        min: min ?? undefined,
        max: max ?? undefined,
        firstDayOfWeek: props.firstDayOfWeek,
        locale,
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        form: props.form,
        startName: props.startName,
        endName: props.endName,
        side: props.side,
        align: props.align ?? "end",
        sideOffset: props.sideOffset ?? 4,
        alignOffset: props.alignOffset,
        collisionAvoidance: props.collisionAvoidance,
        collisionBoundary: props.collisionBoundary,
        collisionPadding: props.collisionPadding,
        sticky: props.sticky,
        positionMethod: props.positionMethod,
        disableAnchorTracking: props.disableAnchorTracking,
        anchor: props.anchor,
        topLayer: props.topLayer,
      },
      onEmit: coreEmit,
      view: (core) => {
        const { ends } = core;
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
                const member = editBuilt(frame.member(element), (built) => {
                  const { "aria-invalid": _, ...attrs } = built.attrs;
                  return { ...built, attrs: endInvalid ? { ...attrs, "aria-invalid": "true" } : attrs };
                });
                return field.input(
                  styled(member, cn(dateEntryInputClass, styles.input()), {
                    id: end === "start" ? inputId : `${inputId}-end`,
                    "data-slot": "date-picker-input",
                    "data-size": size,
                    "aria-label": named(strings.format(end === "start" ? "startDate" : "endDate")),
                    // An input is 20 characters wide by default; each end is as wide as its date,
                    // as React Fuse's segment row is, so both ends and the trigger share a line.
                    size: String(field.pattern.length),
                    ...DATE_ENTRY_RING,
                  })
                );
              };
            const timeField = (end: "start" | "end") =>
              timeInputOf(h, {
                time: end === "start" ? startTime : endTime,
                label,
                locale,
                disabled,
                readOnly: props.readOnly,
                size,
                inBox: false,
                word: end === "start" ? "startTime" : "endTime",
                key: end,
              });
            const presets = presetParts<Msg, { readonly range: DateRangePickerRange }>(
              { keys: core.keys, inputId, presetsName: strings.format("presets"), state },
              ({ range }) => {
                const days = ordered(range.start, range.end);
                const checked =
                  ends.start !== null &&
                  ends.end !== null &&
                  DateTime.Equivalence(ends.start, days.start) &&
                  DateTime.Equivalence(ends.end, days.end);
                return { value: presetValue(days), checked };
              }
            );
            return frame.draw(
              Positioner(h, {
                view: (adapter) =>
                  rangeCalendarView(
                    h,
                    core,
                    {
                      locale,
                      min,
                      max,
                      isDateUnavailable,
                      value: value === null ? null : ordered(value.start, value.end),
                      inert: readOnly || disabled,
                      rootClass: styles.calendar(),
                      focusTabStop: true,
                    },
                    (calendar) =>
                      view({
                        ...calendar,
                        ...presets,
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
                        startInput: endInput("start"),
                        endInput: endInput("end"),
                        separator: (element) =>
                          styled(element.children("–"), styles.separator(), {
                            "data-slot": "date-range-picker-separator",
                            "aria-hidden": "true",
                          }),
                        trigger: (element) =>
                          drawTrigger(
                            h,
                            core.trigger({
                              element: triggerBuilder(element, {
                                triggerId: `${inputId}-trigger`,
                                name,
                                description: describedBy,
                              }),
                              disabled: disabled || readOnly,
                            }),
                            readOnly
                          ),
                        portal: core.portal,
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
                      })
                  ),
              })
            );
          },
        });
      },
    });
  };
  // The strings and today need the locale and the zone before the core's call, so either one from
  // the nearest provider draws the whole picker inside a `LocaleReader`.
  const { locale, today } = props;
  return locale !== undefined && today !== undefined
    ? draw(locale, NO_PROVIDER, key)
    : LocaleReader(h, {
        key,
        view: (reader) => draw(locale ?? reader.locale ?? DEFAULT_LOCALE, reader, undefined),
      });
};
