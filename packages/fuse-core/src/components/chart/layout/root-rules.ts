// The rules a cartesian Root and a clock's dial check on their own props before they build a model,
// and the scalar key a range prop compares by. Both renderers' Roots throw these, so they share one
// wording.
import type { ChartClockCycle, ChartConfig, ChartRow, ChartScalar } from "../chart-types";
import type { Interval } from "../format/time-format";
import { intervalNests } from "./coarse-slots";
import { ChartCompositionError } from "./errors";
import { numberOf, stringOf } from "./scalar";

/** The time-axis props a linear Root must leave out. */
type TimeProps = {
  readonly interval?: unknown;
  readonly period?: unknown;
  readonly now?: unknown;
  readonly timeZone?: unknown;
};

/**
 * Throws for a linear axis that names a time-axis prop, or that lies down.
 *
 * @param props - Root's time-axis props.
 * @param orientation - Root's orientation.
 */
export const assertLinearAxis = (props: TimeProps, orientation: "vertical" | "horizontal"): void => {
  const timeProp = (["interval", "period", "now", "timeZone"] as const).find(
    (name) => props[name] !== undefined
  );
  if (timeProp !== undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "x-type-mismatch",
      `received ${timeProp} under xScale="linear", which places numbers and has no time axis. Leave ${timeProp} out, or pass xScale="band" or "point" for a time axis.`
    );
  }
  if (orientation === "horizontal") {
    // A horizontal linear axis is open work, tracked in #704.
    throw new ChartCompositionError(
      "Chart.Root",
      "horizontal-linear-axis",
      'draws xScale="linear" under orientation="horizontal", which gives each row a row of its own and has no numeric axis down the side. Pass orientation="vertical", or xScale="band" for horizontal bars.'
    );
  }
};

/**
 * Throws `unknown-key` for a config key that names no column of any row.
 *
 * @param config - Root's config.
 * @param data - Root's rows.
 */
export const assertConfigFits = <Icon>(config: ChartConfig<Icon>, data: readonly ChartRow[]): void => {
  if (data.length === 0) return;
  const absent = Object.keys(config).find((key) => data.every((row) => !Object.hasOwn(row, key)));
  if (absent !== undefined) {
    throw new ChartCompositionError(
      "Chart.Root",
      "unknown-key",
      `has config key ${JSON.stringify(absent)}, which names no column of any row. Name a number column of the rows.`
    );
  }
};

/**
 * Throws for a config entry that does not fit Root's x axis: a series interval that does not nest
 * Root's, or a `projectedFrom` of the wrong type.
 *
 * @param config - Root's config.
 * @param interval - Root's interval, or undefined off a time axis.
 * @param linear - Whether Root's x axis is linear.
 */
export const assertConfigAxis = <Icon>(
  config: ChartConfig<Icon>,
  interval: Interval | undefined,
  linear: boolean
): void => {
  for (const [key, entry] of Object.entries(config)) {
    if (
      entry.interval !== undefined &&
      (interval === undefined || !intervalNests(interval, entry.interval))
    ) {
      throw new ChartCompositionError(
        "Chart.Root",
        "interval-not-nested",
        interval === undefined
          ? `has config ${JSON.stringify(key)} interval ${JSON.stringify(entry.interval)} on a ${linear ? "linear" : "category"} axis. A series interval needs Root's time axis, so pass interval on Chart.Root.`
          : `has config ${JSON.stringify(key)} interval ${JSON.stringify(entry.interval)}, which does not nest Root's ${JSON.stringify(interval)}. Root's interval is the finest in the chart, so give Root the finest one, and give a series an interval that holds whole Root slots.`
      );
    }
    if (entry.projectedFrom === undefined) continue;
    const named = linear
      ? numberOf(entry.projectedFrom) !== undefined
      : (interval !== undefined) !== (stringOf(entry.projectedFrom) !== undefined);
    if (named) continue;
    throw new ChartCompositionError(
      "Chart.Root",
      "x-type-mismatch",
      linear
        ? `received a ${stringOf(entry.projectedFrom) === undefined ? "Date" : "string"} as config ${JSON.stringify(key)} projectedFrom on a linear axis. Pass the x number.`
        : interval === undefined
          ? `received a Date or number as config ${JSON.stringify(key)} projectedFrom on a category axis. Pass the category string.`
          : `received a string as config ${JSON.stringify(key)} projectedFrom on a time axis. Pass a Date or epoch milliseconds, because a date-only string parses as UTC midnight and lands on the wrong day.`
    );
  }
};

/**
 * Whether a slot length nests in a cycle: a day takes quarter-hours or hours, a week hours or days,
 * and a year hours, days or months.
 *
 * @param cycle - The dial's cycle.
 * @param unit - The slot length.
 * @returns Whether the cycle holds whole slots of it.
 */
const nestsIn = (cycle: ChartClockCycle, unit: string): boolean =>
  (cycle === "day" && (unit === "quarter-hour" || unit === "hour")) ||
  (cycle === "week" && (unit === "hour" || unit === "day")) ||
  (cycle === "year" && (unit === "hour" || unit === "day" || unit === "month"));

/**
 * Throws for a clock dial with no zone, an interval that does not nest in the cycle, or a series
 * interval that does not nest in both.
 *
 * @param cycle - The dial's cycle.
 * @param interval - Root's interval.
 * @param config - Root's config.
 * @param timeZone - The dial's zone, from the Root or the locale provider.
 * @throws {ChartCompositionError} `time-axis-without-zone` or `interval-not-nested`.
 */
export function assertDial<Icon>(
  cycle: ChartClockCycle,
  interval: Interval,
  config: ChartConfig<Icon>,
  timeZone: string | undefined
): asserts timeZone is string {
  if (timeZone === undefined) {
    throw new ChartCompositionError(
      "ClockChart.Root",
      "time-axis-without-zone",
      'draws a dial with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
    );
  }
  if (!nestsIn(cycle, interval)) {
    throw new ChartCompositionError(
      "ClockChart.Root",
      "interval-not-nested",
      `has interval ${JSON.stringify(interval)}, which does not nest the ${JSON.stringify(cycle)} cycle. A day takes quarter-hours or hours, a week hours or days, and a year hours, days or months.`
    );
  }
  for (const [key, entry] of Object.entries(config)) {
    const own = entry.interval;
    if (own === undefined) continue;
    if (!nestsIn(cycle, own) || !intervalNests(interval, own)) {
      throw new ChartCompositionError(
        "ClockChart.Root",
        "interval-not-nested",
        `has config ${JSON.stringify(key)} interval ${JSON.stringify(own)}, which does not nest Root's ${JSON.stringify(interval)} inside the ${JSON.stringify(cycle)} cycle.`
      );
    }
  }
}

/**
 * A scalar as text that tells a `Date`, a number and a string apart.
 *
 * @param value - The scalar.
 * @returns Its key.
 */
export const scalarKey = (value: ChartScalar): string => {
  if (value instanceof Date) return `t${String(value.getTime())}`;
  return stringOf(value) === undefined ? `n${String(numberOf(value))}` : `s${stringOf(value) ?? ""}`;
};

/**
 * Whether two ranges name the same two values, compared as tuples.
 *
 * @param a - One range, or undefined.
 * @param b - The other.
 * @returns Whether they match.
 */
export const sameRange = (
  a: readonly [ChartScalar, ChartScalar] | undefined,
  b: readonly [ChartScalar, ChartScalar] | undefined
): boolean => {
  if (a === undefined || b === undefined) return a === b;
  return scalarKey(a[0]) === scalarKey(b[0]) && scalarKey(a[1]) === scalarKey(b[1]);
};
