import type { SupportedLocale } from "../../intl/supported-locale";
import type { ChartScalar, ValueFormat, XFormat } from "./chart-types";
/**
 * The text of a TableColumn's cell, for a row column the chart does not plot. Its own module,
 * because its `Date` cells print through the time formats, which a table with no TableColumn never
 * needs.
 */
import { CHART_STRINGS } from "./format/chart-strings";
import type { FormattedText } from "./format/formatted-text";
import { formatSlot, PRESET_INTERVAL } from "./format/time-format";
import type { TimePreset } from "./format/time-format";
import { formatValue } from "./format/value-format";
import { numberOf, stringOf } from "./layout/scalar";

/** The Intl date-time option names, which tell an `XFormat` object from Intl number options. */
const DATE_FIELDS = new Set([
  "dateStyle",
  "timeStyle",
  "weekday",
  "era",
  "year",
  "month",
  "day",
  "dayPeriod",
  "hour",
  "minute",
  "second",
  "fractionalSecondDigits",
  "hour12",
  "hourCycle",
]);

/** Whether a format names a time preset. Every ValueFormat is an object, so a string is a preset. */
function isPreset(format: ValueFormat | XFormat): format is TimePreset {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- consumer-owned union: a TableColumn format is a preset string or an options object
  return typeof format === "string";
}

/** Whether a TableColumn format is an `XFormat`, a time preset or Intl date-time options. */
function isTimeFormat(format: ValueFormat | XFormat): format is XFormat {
  return isPreset(format) || Object.keys(format).some((field) => DATE_FIELDS.has(field));
}

/** A TableColumn cell's text, shown and spoken, and whether its format does not fit the cell. */
export type TableColumnText = { readonly text: FormattedText; readonly mismatch: boolean };

/**
 * A TableColumn cell's text, and whether its format does not fit the cell: a number format on a
 * `Date`, or a time format on a number, which the renderer reports as `table-column-format`.
 *
 * @param locale - The chart's locale.
 * @param timeZone - The zone `Date` cells print in.
 * @param cell - The row's own value in the column.
 * @param format - The column's format.
 * @returns The cell's text, shown and spoken, and the mismatch.
 */
export function tableColumnText(
  locale: SupportedLocale,
  timeZone: string,
  cell: ChartScalar,
  format: ValueFormat | XFormat | undefined
): TableColumnText {
  const time = format !== undefined && isTimeFormat(format);
  if (cell instanceof Date) {
    const preset: XFormat = format !== undefined && time ? format : "date";
    const interval = isPreset(preset) ? PRESET_INTERVAL[preset] : "second";
    return {
      text: formatSlot(locale, timeZone, cell.getTime(), interval, preset, "full"),
      mismatch: format !== undefined && !time,
    };
  }
  const number = numberOf(cell);
  if (number !== undefined && Number.isFinite(number)) {
    const value = format !== undefined && !time ? format : {};
    return { text: formatValue(locale, number, value, "full"), mismatch: time };
  }
  const text = stringOf(cell);
  if (text !== undefined) return { text: { text, spoken: text }, mismatch: false };
  return { text: { text: "–", spoken: CHART_STRINGS[locale].missing }, mismatch: false };
}
