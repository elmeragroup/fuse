/**
 * Fuse's DatePicker for Effect UI: the kit's `DatePicker`, its input, trigger, popup and calendar
 * drawn from Fuse's picker, popover and calendar recipes, inside its own Fuse Field.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose `view` draws the parts. The consumer owns `value`, `open`
 *   and `month`, and stores the `date` of `Picked`, the request of `RequestedOpen` and
 *   `RequestedClose`, and the `month` of `RequestedMonth`. The kit composes its own `DateField` and
 *   `Calendar`: the input commits typed text on blur or Enter, and a day press emits `Picked`, then
 *   `RequestedClose`, as React Fuse's `shouldCloseOnSelect` does by default. A Fuse core owns the
 *   kit picker and the picker keys, so one press can emit more than one event, as the kit's own
 *   picker emits `Picked` and `RequestedMonth` together. It returns the `LocaleReader` around its
 *   Fuse Field, with the core inside it, which reads the nearest `LocaleProvider` for a locale or
 *   today the props leave out, so a today that comes or goes, or a locale that names the one in
 *   use, keeps the picker and its typed text. The core is keyed by the locale, and the rest of the
 *   picker's view is drawn inside it. A different locale remounts that view, the popup's content
 *   and `timeField` included: text not yet committed in either input is dropped, not read in an
 *   order it was not typed in.
 * - Values: the kit's `DateTime`. Every date prop takes any `DateTime`, and `Picked` carries a
 *   `DateTime.Utc` at midnight UTC, which denotes a civil day, not an instant. Today is
 *   `props.today`, else the provider's today, which moves at midnight, else the clock in the
 *   provider's zone or the runtime's, as Fuse's Calendar reads it.
 * - Parts: `pickerRoot`, `date-picker`, the column around the box; `group`, `field-group`, the
 *   field box around the input and the trigger, with `data-size` and React Fuse's state
 *   attributes; `input`, `date-picker-input`, the kit's input in the box's row; `trigger`,
 *   `date-picker-trigger`, a ghost `icon-sm` button flush with the box, with the `CalendarBlank`
 *   glyph unless the builder has children; `positioner` and `popup`, `date-picker-popup`, the
 *   kit's manual popover drawn as React Fuse's popover popup; the calendar's parts, as Fuse's
 *   Calendar draws them, with `root` the borderless calendar the picker's recipe puts in the popup.
 *   `pane`, `presets`, `preset` and `presetInput` draw React Fuse's preset group beside the
 *   calendar, and `timeField` a time input under it.
 * - Presets: a preset's radio is checked while the value is its day. Every press on it emits
 *   `Picked` with its day, also on the checked one, and Enter on it applies it instead of
 *   submitting the form around the picker, as React Fuse's preset does. A Fuse part takes these
 *   presses, so the consumer adds no handler. A preset's day outside the shown months also emits
 *   `RequestedMonth`, as the kit asks after a typed day. The radios belong to no form, so a form
 *   around the picker submits none of them.
 * - Names: the trigger and the popup are named "Calendar" and the label, such as "Calendar Moving
 *   date", in the locale's words, as React Fuse names them. The trigger has `aria-haspopup="dialog"`
 *   and `aria-expanded`; the popup is the kit's `dialog`. Days are named as Fuse's Calendar names
 *   them.
 * - Frame: as Fuse's DateField, the picker draws its own Fuse Field through FieldFrame: `label`
 *   names the input, `description` and the shown error describe it. `pickerRoot` is the field's
 *   `focusWithin`, so focus moving from the input to the trigger or into the popup neither touches
 *   the field nor drops its focus. Without `label`, name the input with an `aria-label` on its
 *   builder.
 * - Format hint: an empty input shows the locale's date format as its `placeholder`, as Fuse's
 *   DateField for Effect UI does, such as `mm/dd/yyyy` in en-US and `pp.kk.vvvv` in fi-FI. A
 *   `placeholder` on the input's builder replaces it.
 * - Bounds: `min` and `max` disable the days outside them, and `isDateUnavailable` marks days the
 *   user may focus but not pick. A value outside the bounds or on an unavailable day shows the
 *   field invalid with React Fuse's words, such as "Selected date unavailable.", and its day takes
 *   the calendar's invalid face.
 * - Open and close: the trigger, Enter or Space on it, opens and closes the popup, and
 *   Alt+ArrowDown in the field box opens a closed one, with the reason `"keyboard"`, as React Fuse's
 *   does; a Fuse part takes the key, since the kit's input has none. Opening moves
 *   focus to the calendar's focused day, the selected one or today. Picking a day, Escape, a press
 *   outside or focus leaving the picker requests a close. When the popup closes with focus inside,
 *   focus returns to the trigger. A close other than a day press also emits `RequestedMonth` for
 *   the value's month when the calendar has paged away from it, so the popup opens on the value,
 *   as React Fuse's does.
 * - Disabled while open: the popup stays open, and Escape, a press outside it or focus leaving it
 *   still requests a close, as React Fuse's popover takes them. The kit's picker drops these
 *   requests while disabled, so Fuse's core listens for them itself, and takes Escape with focus
 *   on no control, where disabling the focused control leaves it. That Escape goes through the
 *   kit's dismissal stack, so an overlay opened above the picker, such as a tooltip, takes it
 *   first. Inside a shadow root, open or closed, the root that holds the popup and each root
 *   around it listen, and the innermost root an event passes through decides it, as React Fuse's
 *   range calendar settles an outside press. The kit's picker sees the host as the target of a key
 *   pressed in a shadow root, so the core also takes Escape there while the picker is enabled and
 *   focus is in it or on no control, through the dismissal stack too, and leaves any other Escape
 *   to the layer below. It moves focus back to the trigger when the popup closes with focus inside
 *   it.
 * - Top layer and placement: the positioner is the kit's manual popover in the top layer, its box
 *   reset inline and its place rounded to the device pixel by the kit. It
 *   anchors to the trigger and opens 4px below it, aligned to its end, as React Fuse's popup does,
 *   and flips where it does not fit. `anchor`, `align` and `sideOffset` override these.
 * - Read-only: the input keeps focus and selection but commits nothing, and the trigger is
 *   disabled, as in React Fuse.
 * - Time: give `time` its value and its `Committed` handler, and draw `timeField(h.input)` in the
 *   popup under the calendar, where React Fuse draws its `DatePicker.TimeInput`. It is Fuse's
 *   TimeField, named "Time, " and the label.
 * - Forms: with `name`, the kit's hidden input submits the date as `YYYY-MM-DD`, `""` when empty.
 *   The message of a value out of bounds or unavailable is the input's custom validity, so the
 *   form refuses to submit it, as React Fuse's native validation does. A read-only input is barred
 *   from the form's checks, so a read-only picker submits its value whatever it is.
 *
 * **Decided differences from React Fuse**
 *
 * - One text input instead of segments, as the kit draws it: one tab stop before the trigger, no
 *   per-unit stepping, and no hidden "Selected Date" note. The text starts the segments' 2px inset
 *   nearer the box's edge. The box is no `group`, since the input carries the label's name.
 * - No `PlainDateTime` or `ZonedDateTime` value kinds, no `granularity`, `hourCycle`,
 *   `hideTimeZone`, `timeZone` or `pageBehavior`: the value is the kit's civil day, and a time is a
 *   separate `TimeOfDay`. The month buttons step one month.
 * - A typed date outside `min` or `max` is refused and the input shows the value again, as the kit
 *   does. React Fuse commits it and shows it invalid. A typed unavailable day is picked and shows
 *   invalid, as in React Fuse.
 * - Home and End move to the week's edges, as in Fuse's Calendar for Effect UI.
 * - Focus returns to the trigger on close, also when the popup opened from the input. React Fuse
 *   returns it to the segment it opened from.
 * - No `defaultValue`, `defaultOpen`, `onChange`, `onOpenChange`, `shouldCloseOnSelect` or
 *   `container`: the model owns the value and the open state, and the positioner is in the top
 *   layer.
 * - A popup the consumer closes itself, or a value it sets while the popup is closed, opens on the
 *   consumer's `month`, as the kit's picker does: the picker asks for the value's month only as it
 *   asks to close. React Fuse's popup always opens on the value.
 * - `RequestedOpen` also carries `"keyboard"`, which the kit's reasons lack, so `onEmit` takes
 *   Fuse's `DatePickerEvents`, a wider type than the kit's.
 * - A preset's radio takes no `change` handler: the picker emits `Picked` for each press, so a
 *   chained handler would send its message a second time.
 * - A preset is checked while the value is its day, so two presets on one day are both checked.
 *   React Fuse checks the pressed one by its key; here a preset has no key.
 * - `errorMessage` shows only while the field is invalid, as Fuse's FieldFrame records.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as DateTime from "effect/DateTime";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { DatePicker as KitDatePicker } from "effect/ui/kit";
import type {
  DatePickerChangeReason as KitDatePickerChangeReason,
  DatePickerEvents as KitDatePickerEvents,
  DatePickerProps as KitDatePickerProps,
} from "effect/ui/kit";
import * as View from "effect/ui/View";

import { datePickerVariants } from "@elmeragroup/fuse-core/components/date-picker/date-picker-variants";
import { datePickerStrings } from "@elmeragroup/fuse-core/components/date-picker/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { fuseCalendarParts, styledRoot, toDay, todayFrom } from "./internal/calendar-grid";
import type { GridParts, TodaySource } from "./internal/calendar-grid";
import { dateValidation, timeInputOf } from "./internal/date-entry";
import type { TimeEntry, TimeInputBuilder } from "./internal/date-entry";
import { datePickerCore } from "./internal/date-picker-core";
import { pickerShellParts } from "./internal/date-picker-shell";
import type { PickerShellParts } from "./internal/date-picker-shell";
import { EnterRepeatGuard } from "./internal/enter-repeat-guard";
import { failureBoundary } from "./internal/failure-boundary";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import type { OnEmit } from "./internal/picker-keys";
import { Positioner } from "./internal/positioner";
import { styled } from "./internal/styled";

const LocaleReader = makeLocaleReader("DatePicker");

const OverlayExclusionReader = makeOverlayExclusionReader("DatePicker");

export type { DatePickerPresetOptions } from "./internal/date-picker-shell";

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type DatePickerSize = "default" | "sm";

/**
 * Why a Fuse date picker asks to open or close its popup: the kit's reasons, and `"keyboard"` for
 * Alt+ArrowDown in the field box, which opens it, as React Fuse names that open.
 */
export type DatePickerChangeReason = KitDatePickerChangeReason | "keyboard";

/**
 * What a Fuse date picker emits: the kit's events, with `RequestedOpen` also for Alt+ArrowDown,
 * and `Picked` also for a press on a preset.
 */
export type DatePickerEvents =
  | Exclude<KitDatePickerEvents, { readonly _tag: "RequestedOpen" }>
  | { readonly _tag: "RequestedOpen"; readonly reason: DatePickerChangeReason };

/** The kit picker's parts. */
type KitParts = Component.Headless.Parts<typeof KitDatePicker>;

/**
 * The parts a Fuse date picker gives its `view`: the kit's, with the input, trigger, positioner,
 * popup and calendar drawn from Fuse's recipes, and the parts Fuse adds.
 *
 * @template Msg - The message the picker's view sends.
 */
export type DatePickerParts<Msg> = Omit<KitParts, keyof GridParts | keyof PickerShellParts<Msg>> &
  GridParts &
  PickerShellParts<Msg> & {
    /** The kit calendar's root, drawn as React Fuse's calendar inside a picker's popup. */
    readonly root: KitParts["root"];
    /**
     * The consumer's `h.input`, drawn as Fuse's TimeField for the `time` option, to go under the
     * calendar in the popup. `null` without `time`.
     */
    readonly timeField: <R = never>(element: TimeInputBuilder<Msg, R>) => View.Content<Msg, R> | null;
  };

/** Props for `DatePicker`: the kit's, with `today` and `locale` optional and `locale` one of Fuse's. */
export type DatePickerProps = Omit<KitDatePickerProps, "today" | "locale"> & {
  /** Today. Today's date in the provider's time zone when left out. */
  readonly today?: DateTime.DateTime | undefined;
  /** The locale of the input, the calendar and the names. The provider's, else `en-US`, when left out. */
  readonly locale?: SupportedLocale | undefined;
};

/**
 * Options for a Fuse date picker: the kit's, the labeled frame's, `isDateUnavailable`, Fuse's
 * `size` and `invalid`, an optional time, and a `view` over the styled parts.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type DatePickerOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitDatePicker<Msg, RV, RF>>[1],
  "props" | "view" | "onEmit"
> &
  FieldFrameOptions<Msg> & {
    readonly props: DatePickerProps;
    /** The consumer's messages for the picker's events, as the kit's `onEmit` takes them. */
    readonly onEmit?: OnEmit<DatePickerEvents, Msg>;
    /**
     * Days the user may focus but not pick, such as fully booked ones, and a value that shows
     * invalid. It gets the day as a midnight-UTC `DateTime.Utc`.
     */
    readonly isDateUnavailable?: ((date: DateTime.Utc) => boolean) | undefined;
    /** The field box's control size, written as the box's `data-size`. `default` when left out. */
    readonly size?: DatePickerSize | undefined;
    /** Whether the picker is invalid whatever its value: the box takes the invalid look and the error shows. */
    readonly invalid?: boolean | undefined;
    /** The input's id, which the label points at. Generated when left out. */
    readonly id?: string | undefined;
    /** A time of day the picker also edits, in the input `timeField` draws in the popup. */
    readonly time?: TimeEntry<Msg> | undefined;
    readonly view: (parts: DatePickerParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  };

const styles = datePickerVariants();

/**
 * Fuse's DatePicker drawn on the kit's date picker, inside its own Fuse Field. It returns the
 * `LocaleReader` that draws the Field, with the nearest provider's locale and today where the
 * props leave them out.
 *
 * @template Msg - The message the picker's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the labeled frame's, `isDateUnavailable`, `size`, `invalid`,
 *   `id`, `time` and the `view`.
 * @returns The `LocaleReader` around the Field and the kit picker.
 */
export const DatePicker = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: DatePickerOptions<Msg, RV, RF>
) => {
  const {
    props,
    isDateUnavailable,
    size = "default",
    invalid = false,
    id,
    time,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
    view,
    onEmit,
    ...kit
  } = options;
  const draw = (locale: SupportedLocale, source: TodaySource) => {
    const today = props.today ?? todayFrom(source);
    const min = props.min === undefined ? null : toDay(props.min);
    const max = props.max === undefined ? null : toDay(props.max);
    const value = props.value === null ? null : toDay(props.value);
    const failure = dateValidation(value, { min: props.min, max: props.max, isDateUnavailable }, locale);
    const shownInvalid = invalid || failure !== null;
    const strings = new LocalizedStringFormatter(locale, datePickerStrings);
    const name =
      label === undefined || label === ""
        ? strings.format("calendar")
        : `${strings.format("calendar")} ${label}`;
    return OverlayExclusionReader(h, {
      view: ({ excluded }) =>
        FieldFrame<Msg, RV | RF, "label">(h, {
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
            // The label points `for` at the id the field gives its control; the picker's input is the
            // field's `member`, which writes no id, so it takes that one, and the trigger one after it.
            const inputId = String(frame.label(h.label).elementAttrs.for);
            const triggerId = `${inputId}-trigger`;
            // The field's `disabled` covers a disabled `FieldSet` around it. The popup anchors to the
            // trigger, 4px below it and aligned to its end, as React Fuse's popover does.
            const kitProps: KitDatePickerProps = {
              ...props,
              today,
              locale,
              disabled,
              anchor: props.anchor ?? triggerId,
              align: props.align ?? "end",
              sideOffset: props.sideOffset ?? 4,
            };
            return frame.draw(
              datePickerCore(h, {
                ...kit,
                // Keyed by the locale, so a new locale remounts the picker rather than reading its text
                // in another order.
                key: locale,
                props: kitProps,
                onEmit,
                // Inside a SkeletonReveal's ghost or leaving content the picker draws no popup, as Popover.
                view: (picker) =>
                  Positioner(h, {
                    ...failureBoundary(kit),
                    view: (adapter) =>
                      // A held Enter would pick again on each repeat, so the calendar's root cancels
                      // repeats, as Fuse's Calendar does.
                      EnterRepeatGuard(h, {
                        ...failureBoundary(kit),
                        view: (guard) => {
                          const { keys, dismissal, validity, ...kitParts } = picker;
                          const calendar = fuseCalendarParts(h, kitParts, {
                            locale,
                            min,
                            max,
                            isDateUnavailable,
                          });
                          const root: KitParts["root"] = View.wrapPart(
                            kitParts.root,
                            <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                              guard.root(
                                kitParts.root(
                                  styledRoot(styled(element, styles.calendar()), "calendar", {
                                    "data-invalid": value !== null && failure !== null,
                                  })
                                )
                              )
                          );
                          const shell = pickerShellParts(h, kitParts, {
                            frame,
                            adapter,
                            keys,
                            dismissal,
                            validity,
                            failure: failure ?? "",
                            inputId,
                            triggerId,
                            name,
                            size,
                            locale,
                            value,
                            presetsName: strings.format("presets"),
                            open: kitParts.open,
                            described:
                              description !== undefined && description !== null && description !== false,
                            state: {
                              invalid: shownInvalid,
                              disabled,
                              readOnly: props.readOnly === true,
                              required: props.required === true,
                            },
                            excluded,
                          });
                          return view({
                            ...kitParts,
                            ...calendar,
                            ...shell,
                            root,
                            timeField: <R = never>(element: TimeInputBuilder<Msg, R>) =>
                              timeInputOf(h, {
                                time,
                                label,
                                locale,
                                disabled,
                                readOnly: props.readOnly,
                                size,
                                inBox: false,
                              })(element.class(styles.timeInput())),
                          });
                        },
                      }),
                  }),
              })
            );
          },
        }),
    });
  };
  // The strings and today need the locale and the zone before the kit's call. The reader stays
  // outside whether or not the props name them, so a `today` that comes or goes, or a `locale` that
  // names the one in use, keeps the picker and its typed text.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE, reader),
  });
};
