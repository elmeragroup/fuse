/**
 * Fuse's RangeCalendar for Effect UI: the kit's `RangeCalendar`, its grid drawn from Fuse's
 * calendar recipe, as React Fuse's RangeCalendar draws it from Calendar's.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose `view` draws the parts. The consumer owns `value`, a
 *   `{ start, end }` range or `null`, and `month`, and stores the `start` and `end` of `Picked` and
 *   the `month` of `RequestedMonth`. The first press sets the anchor, and the second emits `Picked`
 *   with the two days in order. It returns the `LocaleReader` around the kit call, which reads
 *   the nearest `LocaleProvider` for a locale or today the props leave out, so one that comes or
 *   goes keeps the calendar and a first day pressed in it.
 * - Values: the kit's `DateTime`. Every date prop takes any `DateTime`, and `Picked` carries two
 *   `DateTime.Utc` values at midnight UTC, each denoting a civil day, not an instant.
 * - Today: as `Calendar`'s, from `props.today`, else the provider's today, which moves at
 *   midnight, else the clock in the provider's zone or the runtime's.
 * - Parts: `Calendar`'s, drawn alike; the root's slot is `range-calendar`, and the parts object
 *   also exposes the kit's `anchor`. The root's first child is a hidden prompt, "Click to start
 *   selecting date range" or "Click to finish selecting date range" in en-US, with an id the
 *   calendar owns, which the tab-stop day's `aria-describedby` points at while the user can pick
 *   it.
 * - Names: a day is named as `Calendar`'s. When no range is in progress, the name of each
 *   reachable end of the value includes the range's description, as in "Selected Range: Monday,
 *   October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected".
 * - States: the recipe styles React Fuse's range attributes, so the wrapper maps the kit's to them
 *   on each day and its cell. The shown range, the one in progress or else the value, takes
 *   `data-selected` and `data-in-range`, its ends `data-selection-start` and
 *   `data-selection-end` from the kit's `data-range-start` and `data-range-end`, and a range in
 *   progress `data-highlighted`. Disabled days, including days out of bounds, take no Fuse
 *   selection flags. A disabled end keeps the kit's `data-range-start` or `data-range-end`.
 *   When no range is in progress, the root takes `data-invalid` if either end of the value falls
 *   out of bounds or `isDateUnavailable` marks it unavailable. In an invalid range, each
 *   reachable day takes `data-invalid` and `aria-invalid`. Its cell shows the error band, and
 *   each reachable end shows the error face. An unavailable day inside a valid range takes no
 *   selection flags, so the band breaks there, as in React Fuse. The root takes `data-selecting`
 *   while a range is in progress. A cell's `aria-selected` follows the shown range, as React
 *   Fuse's does, where the kit's follows the value.
 * - Unavailable days: as in React Fuse, the `day` part never marks a day unavailable if the
 *   calendar is disabled, the day is out of bounds or it belongs to a neighboring month.
 * - Field: as `Calendar`'s.
 * - Focus and keys: as `Calendar`'s, plus Escape on a day, which drops a range in progress. Holding
 *   Enter anchors once, as in React Fuse; its auto-repeat neither completes nor drops the range.
 * - A resting pointer: a day drawn under a pointer that has not moved, as after Page Down, does not
 *   take the end of a range in progress until the pointer moves, as in React Fuse. The kit previews
 *   on `pointerenter`, so the root holds those back with `StillPointerGuard`.
 *
 * **Decided differences from React Fuse**
 *
 * - A range may span unavailable days, as the kit's does: an unavailable day can't be an end, but
 *   the kit does not narrow the second press to the run of available days around the anchor.
 *   Validate a span in the consumer's `update`.
 * - A press outside the calendar, or focus leaving it, leaves a range in progress open. React
 *   Fuse's completes it, or drops it with `commitBehavior="reset"`. No `commitBehavior`.
 * - Each of `Calendar`'s decided differences: Home and End go to the week's edges; a day does
 *   not take focus back when a disabled calendar is enabled again; no
 *   `PlainDateTime` or `ZonedDateTime` value kinds and no `pageBehavior`; no `defaultValue` or
 *   change details; the live region is each month heading; native `disabled` on days out of
 *   bounds; a neighboring month's day stays enabled and invisible; the kit's own
 *   attributes, `data-range-start` and `data-range-end` among them, stay beside React Fuse's.
 */
import type * as DateTime from "effect/DateTime";
import type * as Html from "effect/ui/html/Html";
import { RangeCalendar as KitRangeCalendar } from "effect/ui/kit";
import type { RangeCalendarProps as KitRangeCalendarProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { toDay, todayFrom } from "./internal/calendar-grid";
import type { TodaySource } from "./internal/calendar-grid";
import { failureBoundary } from "./internal/failure-boundary";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { ordered, rangeCalendarView } from "./internal/range-calendar-grid";
import type { RangeCalendarParts } from "./internal/range-calendar-grid";

const LocaleReader = makeLocaleReader("RangeCalendar");

export type { RangeCalendarParts } from "./internal/range-calendar-grid";

/** Props for `RangeCalendar`: the kit's, with `today` and `locale` optional and `locale` one of Fuse's. */
export type RangeCalendarProps = Omit<KitRangeCalendarProps, "today" | "locale"> & {
  /** Today. Today's date in the provider's time zone when left out. */
  readonly today?: DateTime.DateTime | undefined;
  /** The locale of the names and labels. The provider's, else `en-US`, when left out. */
  readonly locale?: SupportedLocale | undefined;
};

/** Options for `RangeCalendar`: the kit's options, Fuse's props, `isDateUnavailable` and a `view`. */
export type RangeCalendarOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitRangeCalendar<Msg, RV, RF>>[1],
  "props" | "view"
> & {
  readonly props: RangeCalendarProps;
  /**
   * Days the user may focus but not pick as an end. The `day` part marks a day unavailable when
   * this returns `true`, unless the part is given its own `unavailable`. It gets the day as a
   * midnight-UTC `DateTime.Utc`. As in React Fuse, the part never marks a day unavailable if
   * the calendar is disabled, the day is out of bounds or it belongs to a neighboring month.
   */
  readonly isDateUnavailable?: ((date: DateTime.Utc) => boolean) | undefined;
  /** The calendar's whole view, from the styled parts. */
  readonly view: (parts: RangeCalendarParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's RangeCalendar drawn on the kit's range calendar. It returns the `LocaleReader` that draws
 * it, with the nearest provider's locale and today where the props leave them out.
 *
 * @template Msg - The message the calendar's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, Fuse's props, `isDateUnavailable` and the `view`.
 * @returns The `LocaleReader` around the kit range calendar.
 */
export const RangeCalendar = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: RangeCalendarOptions<Msg, RV, RF>
) => {
  const { props, isDateUnavailable, view, ...kit } = options;
  const draw = (
    locale: SupportedLocale,
    source: TodaySource
  ): ReturnType<typeof KitRangeCalendar<Msg, RV, RF>> => {
    const today = props.today ?? todayFrom(source);
    const kitProps: KitRangeCalendarProps = { ...props, today, locale };
    const min = props.min === undefined ? null : toDay(props.min);
    const max = props.max === undefined ? null : toDay(props.max);
    return KitRangeCalendar(h, {
      ...kit,
      props: kitProps,
      view: (calendar) =>
        rangeCalendarView(h, {
          ...failureBoundary(kit),
          calendar,
          context: {
            locale,
            min,
            max,
            isDateUnavailable,
            value: props.value === null ? null : ordered(props.value.start, props.value.end),
            inert: props.readOnly === true || props.disabled === true,
            rootClass: undefined,
          },
          view,
        }),
    });
  };
  // The reader stays outside whether or not the props name a locale and today, so one that comes
  // or goes keeps the calendar and a first day pressed in it.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE, reader),
  });
};
