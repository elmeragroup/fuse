import type { ReactElement } from "react";

import { Calendar } from "@elmeragroup/fuse/calendar";
import { RangeCalendar } from "@elmeragroup/fuse/range-calendar";
import "@elmeragroup/fuse/temporal-polyfill";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import type { CalendarFixtureOptions } from "../effect/calendar";
import { renderIn } from "../render-in";

// React Fuse drawing the calendars of `../effect/calendar.ts`, in en-US, with the parts React
// Fuse's own tests compose and its default months.

const plainDay = (iso: string | null) => (iso === null ? undefined : Temporal.PlainDate.from(iso));

function Header({ parts }: { readonly parts: typeof Calendar | typeof RangeCalendar }): ReactElement {
  return (
    <parts.Header>
      <parts.DecrementMonth />
      <parts.VisibleRangeHeading />
      <parts.IncrementMonth />
    </parts.Header>
  );
}

function CalendarOracle(options: CalendarFixtureOptions): ReactElement {
  const unavailable = new Set(options.unavailable);
  return (
    <LocaleProvider locale="en-US">
      <Calendar.Root
        value={plainDay(options.start) ?? null}
        visibleMonths={options.months}
        minValue={plainDay(options.min)}
        maxValue={plainDay(options.max)}
        isDateUnavailable={(date) => unavailable.has(date.toString())}
        disabled={options.disabled}>
        <Header parts={Calendar} />
        <Calendar.Months />
      </Calendar.Root>
    </LocaleProvider>
  );
}

function RangeCalendarOracle(options: CalendarFixtureOptions): ReactElement {
  const unavailable = new Set(options.unavailable);
  const start = plainDay(options.start);
  const end = plainDay(options.end);
  return (
    <LocaleProvider locale="en-US">
      <RangeCalendar.Root
        value={start === undefined || end === undefined ? null : { start, end }}
        visibleMonths={options.months}
        minValue={plainDay(options.min)}
        maxValue={plainDay(options.max)}
        isDateUnavailable={(date) => unavailable.has(date.toString())}
        disabled={options.disabled}>
        <Header parts={RangeCalendar} />
        <RangeCalendar.Months />
      </RangeCalendar.Root>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's Calendar, as `mountCalendar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCalendarOracle = (options: CalendarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<CalendarOracle {...options} />, theme);

/**
 * Renders React Fuse's RangeCalendar, as `mountRangeCalendar` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderRangeCalendarOracle = (options: CalendarFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<RangeCalendarOracle {...options} />, theme);
