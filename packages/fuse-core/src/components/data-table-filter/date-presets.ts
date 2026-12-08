// The date presets' catalog: each key names a whole calendar period around today, or a span that
// ends today. It is pure and has no React, so a server imports it as it is and its ranges are
// unit-tested on their own. It computes on ISO date strings through UTC dates, without Temporal,
// so the filter needs no polyfill. Each week starts on the day the Temporal core's week table
// gives for the locale.

import type { SupportedLocale } from "../../intl/supported-locale";
import { firstDayOfWeek } from "../../temporal/week-info";
import type { FilterOperator, IsoDate } from "./filter-model";

/** A preset a date field can offer. Each is a whole calendar period, or a span ending today. */
export type DatePresetKey =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "lastWeek"
  | "last7Days"
  | "last30Days"
  | "thisMonth"
  | "lastMonth"
  | "thisYear"
  | "lastYear";

/** The presets a date field offers when it lists none. */
export const DEFAULT_DATE_PRESETS = [
  "today",
  "last7Days",
  "last30Days",
  "thisMonth",
  "thisYear",
] as const satisfies readonly DatePresetKey[];

/** A calendar date from a year, a zero-based month and a day, which `Date.UTC` normalizes. */
function utcDate(year: number, month: number, day: number): IsoDate {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** A date's year, zero-based month and day. */
function partsOf(date: IsoDate): readonly [year: number, month: number, day: number] {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return [year, month - 1, day];
}

/** An ISO date moved by whole days, negative to go back. */
function addDays(date: IsoDate, days: number): IsoDate {
  const [year, month, day] = partsOf(date);
  return utcDate(year, month, day + days);
}

/** The seven days of the week that holds a date, from the locale's first day. */
function weekOf(date: IsoDate, locale: SupportedLocale): readonly [IsoDate, IsoDate] {
  const [year, month, day] = partsOf(date);
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
  // getUTCDay numbers Sunday 0 and firstDayOfWeek numbers it 7; the remainder makes them agree.
  const first = addDays(date, -((weekday - firstDayOfWeek(locale) + 7) % 7));
  return [first, addDays(first, 6)];
}

/** The first and last day of the month `offset` months from a date's month. */
function monthOf(date: IsoDate, offset: number): readonly [IsoDate, IsoDate] {
  const [year, month] = partsOf(date);
  // From the 1st, so a 31st never overflows into the month after. Day 0 of the next month is the
  // month's last day.
  return [utcDate(year, month + offset, 1), utcDate(year, month + offset + 1, 0)];
}

/** January 1 and December 31 of the year `offset` years from a date's year. */
function yearOf(date: IsoDate, offset: number): readonly [IsoDate, IsoDate] {
  const [year] = partsOf(date);
  return [utcDate(year + offset, 0, 1), utcDate(year + offset, 11, 31)];
}

/**
 * A preset's first and last day. A period, such as This month, covers the whole period, days after
 * today included. Last 7 days and Last 30 days end today.
 *
 * @param key - The preset.
 * @param today - Today's calendar date in the Root's time zone.
 * @param locale - The Root's locale. Weeks start on Sunday in en-US and on Monday in nb-NO, sv-SE
 *   and fi-FI.
 * @returns The range, first day first.
 */
export function datePresetRange(
  key: DatePresetKey,
  today: IsoDate,
  locale: SupportedLocale
): readonly [IsoDate, IsoDate] {
  switch (key) {
    case "today":
      return [today, today];
    case "yesterday": {
      const yesterday = addDays(today, -1);
      return [yesterday, yesterday];
    }
    case "thisWeek":
      return weekOf(today, locale);
    case "lastWeek":
      return weekOf(addDays(today, -7), locale);
    case "last7Days":
      return [addDays(today, -6), today];
    case "last30Days":
      return [addDays(today, -29), today];
    case "thisMonth":
      return monthOf(today, 0);
    case "lastMonth":
      return monthOf(today, -1);
    case "thisYear":
      return yearOf(today, 0);
    case "lastYear":
      return yearOf(today, -1);
  }
}

/**
 * Whether a preset names one day, so a field without `isBetween` can still write it as `is`. It
 * reads the key, never a range, so a period that happens to be one day long stays a period.
 *
 * @param key - The preset.
 * @returns Whether it is Today or Yesterday.
 */
export function isOneDayPreset(key: DatePresetKey): boolean {
  return key === "today" || key === "yesterday";
}

/** The filter a date preset writes: `isBetween` over its range, or `is` on its one day. */
export type DatePresetWrite = {
  readonly operator: FilterOperator<"date">;
  readonly values: readonly IsoDate[];
};

/** A preset a date editor offers, with the filter it writes. */
export type DatePresetOffer = { readonly key: DatePresetKey; readonly write: DatePresetWrite };

/**
 * The presets a date editor offers, in the field's order, or the default five when it lists none.
 * A key listed twice shows once, at its first place. Each writes `isBetween` over its range. On a
 * field whose operators leave out `isBetween`, Today and Yesterday write `is` on their day if the
 * field allows it, and the editor leaves the other presets out.
 *
 * @param keys - The field's `presets`, if any.
 * @param today - Today's calendar date in the field's time zone.
 * @param locale - The locale, which decides the first day of a week.
 * @param allowed - The operators the field allows.
 * @returns The presets the editor shows, with what each writes.
 */
export function datePresetOffers(
  keys: readonly DatePresetKey[] | undefined,
  today: IsoDate,
  locale: SupportedLocale,
  allowed: readonly FilterOperator[]
): readonly DatePresetOffer[] {
  return [...new Set(keys ?? DEFAULT_DATE_PRESETS)].flatMap((key): readonly DatePresetOffer[] => {
    const range = datePresetRange(key, today, locale);
    if (allowed.includes("isBetween")) {
      return [{ key, write: { operator: "isBetween", values: range } }];
    }
    if (isOneDayPreset(key) && allowed.includes("is")) {
      return [{ key, write: { operator: "is", values: [range[0]] } }];
    }
    return [];
  });
}
