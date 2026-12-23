/**
 * Fuse's Calendar for Effect UI: the kit's `Calendar`, its grid drawn from Fuse's calendar recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose `view` draws the parts. The consumer owns `value` and
 *   `month`, stores the `date` of `Picked` and the `month` of `RequestedMonth`, and draws `root`,
 *   `previous`, `next` and each entry of `months` with its `heading`, `grid`, `cell` and `day`. It
 *   returns the `LocaleReader` around the kit call, which reads the nearest `LocaleProvider` for a
 *   locale or today the props leave out, so one that comes or goes keeps the calendar.
 * - Values: the kit's `DateTime`. Every date prop takes any `DateTime`, and `Picked` carries a
 *   `DateTime.Utc` at midnight UTC, which denotes a civil day, not an instant. Read its day with
 *   `DateTime.getPartUtc`. A `DateTime.Zoned` prop counts as its calendar day in its own zone.
 * - Today: `props.today`, else the nearest `LocaleProvider`'s today, which it reads in its
 *   `timeZone` and moves at each midnight there, as React Fuse's calendars roll over. Before the
 *   provider's first read, as in a server render, and with no provider, the calendar reads the
 *   clock as it draws, in the provider's zone or the runtime's, and then marks the day the clock
 *   gave when it drew. Pass `today` from the model for a server render that matches the client.
 * - Parts: the kit's, drawn with React Fuse's slots: `root` (`calendar`, `role="group"`),
 *   `previous` and `next` (`calendar-decrement-month` and `calendar-increment-month`, ghost icon
 *   buttons named "Previous" and "Next" in en-US, with a caret unless the builder has children),
 *   `heading` (`calendar-month-heading`, visually hidden while one month shows), `grid`
 *   (`calendar-day-grid`), `weekday` (`calendar-day-grid-header-cell`, with the locale's short or
 *   narrow weekday unless the builder has children), `cell` (`calendar-day-grid-cell`) and `day`
 *   (`calendar-day-button`, with the day number unless the builder has children). Fuse adds the
 *   parts the kit leaves to the consumer's markup: `header`, `visibleRangeHeading`, `monthList`,
 *   and on each month `root`, `gridHeader`, `gridHeaderRow`, `gridBody` and `gridRow`.
 * - Names: a day is named as in React Fuse: "Today, " before today's name, " selected" after the
 *   selected day's, and ", First available date" or ", Last available date" on the bounds, in the
 *   locale's words. The grid is named by its month heading.
 * - States: the recipe styles React Fuse's day attributes, so the wrapper writes them from the
 *   kit's: `data-current` for the kit's `data-today`, and `data-selected` and `data-invalid` only on
 *   a day the user can reach. Each cell takes the flags of the day it holds for its date, found by
 *   date whatever else the consumer draws in it, so an `unavailable` passed to `day` reaches the
 *   cell; a cell drawn without its day takes the kit's day for its date. The cell's `aria-selected` is present only on the selected
 *   day, as in React Fuse. A selected unavailable day takes `aria-invalid` and the error face.
 *   The root takes `data-invalid` when `isDateUnavailable` marks the value unavailable. If the
 *   value falls out of bounds, only the root takes `data-invalid`. The day stays disabled with
 *   no selection flags.
 * - Unavailable days: `isDateUnavailable` marks days unless the `day` part sets its own `unavailable`.
 *   As in React Fuse, neither marks a day unavailable if the calendar is disabled, the day is out
 *   of bounds or it belongs to a neighboring month. An unavailable day takes focus, is
 *   `aria-disabled`, and is never picked. A cell takes `aria-disabled` when its day is disabled
 *   or unavailable. A cell drawn without its day reads `isDateUnavailable` for its date.
 * - Field: inside a `Field`, apply `field.group` to `root`, `field.member` to each `day`, and pass
 *   `disabled: field.disabled`, as the kit documents.
 * - Month buttons: at a bound, or in a disabled calendar, they stay focusable with
 *   `aria-disabled`, as React Fuse's do, so focus that paged to the last month stays on Next. The
 *   wrapper removes the kit's native `disabled`; the kit refuses a step past the bound itself.
 * - Held Enter: the root cancels Enter's auto-repeat, so holding it on a day picks once.
 * - Focus: one day across all grids is the tab stop. Arrows move a day or a week, PageUp and
 *   PageDown a month, with Shift a year, clamped to `min` and `max`. Moving past the shown months
 *   emits `RequestedMonth`.
 *
 * **Decided differences from React Fuse**
 *
 * - Home and End move to the week's first and last day, as the kit's grid does. React Fuse's move
 *   to the month's.
 * - A calendar disabled while a day has focus gives that focus up, as the kit's does, and focus
 *   stays on the page body when the calendar is enabled again. React Fuse's day takes focus back.
 * - React Fuse's `PlainDateTime` and `ZonedDateTime` value kinds, its Temporal values and its
 *   `pageBehavior` are absent. The month buttons step one month, as the kit's do.
 * - No `defaultValue`, `onValueChange`, `onVisibleRangeChange` or change details: the model owns
 *   `value` and `month`, and `Picked` and `RequestedMonth` stand for the callbacks. A press the
 *   consumer ignores is not canceled; it leaves the model unchanged.
 * - The live region is each month's `heading`, as the kit writes it, where React Fuse's is its one
 *   visible-range heading, silent until the first page. `visibleRangeHeading` here is a plain
 *   heading. A month heading is a `<div>` carrying its own `id`, where React Fuse's puts the id on
 *   a span inside it.
 * - The grid is named by its month heading alone. React Fuse prefixes the root's `aria-label`.
 * - A day out of bounds, or in a disabled calendar, is natively `disabled`, as the kit writes it,
 *   and also carries React Fuse's `aria-disabled`.
 * - A neighboring month's day stays an enabled, invisible button, as the kit draws it; React Fuse
 *   disables it. The wrapper writes React Fuse's `data-disabled` and `aria-disabled` on it, and
 *   neither renderer exposes it to assistive technology.
 * - The kit's `aria-current="date"`, `data-today` and `data-focused` stay on the day beside React
 *   Fuse's attributes, and its `data-disabled` on a disabled grid and month heading.
 * - `locale` is one of Fuse's supported locales, as React Fuse's provider takes. The kit's also
 *   takes any BCP 47 tag.
 */
import type * as DateTime from "effect/DateTime";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Calendar as KitCalendar } from "effect/ui/kit";
import type { CalendarProps as KitCalendarProps } from "effect/ui/kit";
import * as View from "effect/ui/View";

import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { fuseCalendarParts, outOfRange, styledRoot, toDay, todayFrom } from "./internal/calendar-grid";
import type { GridParts, TodaySource } from "./internal/calendar-grid";
import { EnterRepeatGuard } from "./internal/enter-repeat-guard";
import { failureBoundary } from "./internal/failure-boundary";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";

const LocaleReader = makeLocaleReader("Calendar");

export { todayIn } from "./internal/calendar-grid";

type KitParts = Component.Headless.Parts<typeof KitCalendar>;

/** The parts `Calendar`'s `view` draws: the kit's, styled, and the ones Fuse adds. */
export type CalendarParts = Omit<GridParts, "root"> & {
  /**
   * The kit's root, the calendar's `group`. Each day column is at most a seventh of the window,
   * less the calendar's padding and border and 5px at each screen edge, so at large text the
   * calendar fits a phone when it spans the screen edge to edge, as in a picker's popup. The cap
   * reads the window, not the root's parent: inside a page gutter at 200% text the calendar runs
   * past the gutter, and the page scrolls sideways.
   */
  readonly root: KitParts["root"];
};

/** Props for `Calendar`: the kit's, with `today` and `locale` optional and `locale` one of Fuse's. */
export type CalendarProps = Omit<KitCalendarProps, "today" | "locale"> & {
  /** Today. Today's date in the provider's time zone when left out. */
  readonly today?: DateTime.DateTime | undefined;
  /** The locale of the names and labels. The provider's, else `en-US`, when left out. */
  readonly locale?: SupportedLocale | undefined;
};

/** Options for `Calendar`: the kit's options, Fuse's props, `isDateUnavailable` and a `view` over the styled parts. */
export type CalendarOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCalendar<Msg, RV, RF>>[1],
  "props" | "view"
> & {
  readonly props: CalendarProps;
  /**
   * Days the user may focus but not pick, such as fully booked ones. The `day` part marks a day
   * unavailable when this returns `true`, unless the part is given its own `unavailable`. It gets
   * the day as a midnight-UTC `DateTime.Utc`. As in React Fuse, the part never marks a day
   * unavailable if the calendar is disabled, the day is out of bounds or it belongs to a
   * neighboring month.
   */
  readonly isDateUnavailable?: ((date: DateTime.Utc) => boolean) | undefined;
  /** The calendar's whole view, from the styled parts. */
  readonly view: (parts: CalendarParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Calendar drawn on the kit's calendar. It returns the `LocaleReader` that draws it, with
 * the nearest provider's locale and today where the props leave them out.
 *
 * @template Msg - The message the calendar's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, Fuse's props, `isDateUnavailable` and the `view`.
 * @returns The `LocaleReader` around the kit calendar.
 */
export const Calendar = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CalendarOptions<Msg, RV, RF>
) => {
  const { props, isDateUnavailable, view, ...kit } = options;
  const draw = (
    locale: SupportedLocale,
    source: TodaySource
  ): ReturnType<typeof KitCalendar<Msg, RV, RF>> => {
    const today = props.today ?? todayFrom(source);
    const kitProps: KitCalendarProps = { ...props, today, locale };
    const min = props.min === undefined ? null : toDay(props.min);
    const max = props.max === undefined ? null : toDay(props.max);
    const value = props.value === null ? null : toDay(props.value);
    const invalid = value !== null && (outOfRange(value, min, max) || isDateUnavailable?.(value) === true);
    return KitCalendar(h, {
      ...kit,
      props: kitProps,
      view: (calendar) => {
        const parts = fuseCalendarParts(h, calendar, {
          locale,
          min,
          max,
          isDateUnavailable,
        });
        // A held Enter would pick again on each repeat, so the root cancels repeats, as React
        // Fuse's day does.
        return EnterRepeatGuard(h, {
          ...failureBoundary(kit),
          view: (guard) => {
            const root: KitParts["root"] = View.wrapPart(
              calendar.root,
              <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                guard.root(calendar.root(styledRoot(element, "calendar", { "data-invalid": invalid })))
            );
            return view({ ...parts, root });
          },
        });
      },
    });
  };
  // The strings and today need the locale and the zone before the kit's call. The reader stays
  // outside whether or not the props name them, so a `locale` or `today` that comes or goes keeps
  // the calendar.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(props.locale ?? reader.locale ?? DEFAULT_LOCALE, reader),
  });
};
