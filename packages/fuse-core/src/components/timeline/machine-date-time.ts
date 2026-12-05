/**
 * Timeline.Time's `datetime` attribute, shared by React Fuse and fuse-effect.
 */
import { isThemeDevelopment } from "@elmeragroup/fuse-core/theme/validate-theme";

/**
 * An HTML valid date, such as `2026-10-20`, or date-time, such as `2026-10-20T10:00` with optional
 * seconds and fraction. The `time` group holds a date-time's time, and the `offset` group its
 * optional time-zone offset: `Z`, `+02:00` or `+0200`. The JavaScript parser also reads a
 * lowercase `z`; HTML does not.
 */
const HTML_DATE_TIME =
  /^(?<year>\d{4,})-(?<month>\d{2})-(?<day>\d{2})(?<time>[T ](?<hour>\d{2}):\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?<offset>Z|[+-]\d{2}:?\d{2})?)?$/u;

/**
 * Whether a grammar match names a day that fits its month and an hour from 00 to 23. The
 * JavaScript parser rolls `2024-02-30` over to March 1 and `T24:00` over to the next day, where
 * HTML rejects both.
 */
function fitsCalendar({ year, month, day, hour }: Record<string, string | undefined>): boolean {
  const calendarDay = new Date(0);
  calendarDay.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return calendarDay.getUTCDate() === Number(day) && (hour === undefined || Number(hour) < 24);
}

/**
 * The machine-readable value of `Timeline.Time`'s `date`: an HTML date or date-time string as
 * given, else the date's `toISOString()`.
 *
 * @param date - The event's date or instant.
 * @returns The `datetime` attribute's value.
 * @throws RangeError when `date` is not a valid date.
 */
export function machineDateTime(date: string | Date): string {
  const timeDate = new Date(date);
  if (Number.isNaN(timeDate.getTime())) {
    throw new RangeError("Timeline.Time received an invalid date");
  }
  const grammar = date instanceof Date ? null : HTML_DATE_TIME.exec(date);
  if (grammar?.groups === undefined || !fitsCalendar(grammar.groups)) {
    return timeDate.toISOString();
  }
  const { time, offset } = grammar.groups;
  if (isThemeDevelopment() && time !== undefined && offset === undefined) {
    console.warn(
      `Timeline.Time: "${grammar.input}" has no time-zone offset, so it names a different instant in each time zone. Add an offset such as "Z" or "+02:00", or pass a Date.`
    );
  }
  return grammar.input;
}
