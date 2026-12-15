/**
 * The chart types both renderers share: rows, keys, colors, formats and config. This module exports
 * types only. Each renderer adds the types its own props need, such as React Fuse's `style` and
 * `render` props, and binds a series' `icon` to its own icon type.
 */
import type { FormattedText } from "./format/formatted-text";
import type { Interval, TimePreset } from "./format/time-format";
import type { ValueFormat } from "./format/value-format";

export type { FormattedText } from "./format/formatted-text";
export type { Interval, TimePreset } from "./format/time-format";
export type { ChartFractionDigits, ValueFormat } from "./format/value-format";
export type {
  ChartLinearScaleProps,
  ChartSlotScaleProps,
  ChartTimeAxisProps,
  ChartTimeFields,
  ChartXAxisKind,
  ChartXRange,
  ChartXScaleProps,
  ChartXValue,
} from "./chart-x-axis-types";

/**
 * Every value a data cell may hold. Flight serializes each of these, and none is a function.
 *
 * @public
 */
export type ChartScalar = string | number | boolean | Date | null | undefined;

/**
 * An x value. A string is a category, and a `Date` or epoch milliseconds is an instant.
 *
 * @public
 */
export type ChartX = string | number | Date;

/**
 * An instant, as a `Date` or epoch milliseconds.
 *
 * @public
 */
export type ChartInstant = Date | number;

/**
 * The default row type for wrappers that name no row type of their own.
 *
 * @public
 */
export type ChartRow = { readonly [key: string]: ChartScalar };

/**
 * The row constraint of every Root. It maps the row's own keys, so an interface passes as well as a
 * type alias. An index-signature constraint would reject interfaces.
 *
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartRowOf<TRow> = { readonly [K in keyof TRow]: ChartScalar };

/**
 * The keys of `TRow` whose values are assignable to `TValue`. A row type with a string index, such
 * as the default `ChartRow` a wrapper uses, cannot be narrowed, so every key is a `string`.
 *
 * @template TRow - The row type the chart reads.
 * @template TValue - The value type a matching column holds.
 * @public
 */
export type ChartKeyOf<TRow, TValue> = string extends keyof TRow
  ? string
  : {
      [K in keyof TRow]-?: TRow[K] extends TValue ? K : never;
    }[keyof TRow] &
      string;

/**
 * Columns that can be the x axis. A nullable column is not one.
 *
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartXKey<TRow> = ChartKeyOf<TRow, ChartX>;

/**
 * Columns of numbers, which series values and polar values read.
 *
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartSeriesKey<TRow> = ChartKeyOf<TRow, number | null | undefined>;

/**
 * Columns of strings, which polar categories read.
 *
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartCategoryKey<TRow> = ChartKeyOf<TRow, string>;

/**
 * Columns of reading qualities.
 *
 * @template TRow - The row type the chart reads.
 * @public
 */
export type ChartQualityKey<TRow> = ChartKeyOf<TRow, ChartQuality | null | undefined>;

/**
 * The quality of one reading. A number with no quality counts as measured. `"missing"` marks a
 * reading that should exist and does not, whatever its value cell holds.
 *
 * @public
 */
export type ChartQuality = "measured" | "estimated" | "corrected" | "missing";

/**
 * A half-open time window that holds `start` and ends just before `end`, such as one calendar month.
 *
 * @public
 */
export type ChartPeriod = readonly [start: ChartInstant, end: ChartInstant];

/**
 * One of the eight shared categorical roles. Theme layers own the values.
 *
 * @public
 */
export type ChartCategoricalRole = `chart-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

/**
 * One step of the sequential ramp, light to dark.
 *
 * @public
 */
export type ChartSequentialRole = `chart-seq-${1 | 2 | 3 | 4 | 5 | 6 | 7}`;

/**
 * One step of the diverging scale, whose middle step sits at 0.
 *
 * @public
 */
export type ChartDivergingRole = `chart-diverging-${1 | 2 | 3 | 4 | 5 | 6 | 7}`;

/**
 * A role that says a value is favorable or unfavorable. A layout never mixes it with a
 * categorical role.
 *
 * @public
 */
export type ChartSentimentRole = "chart-sentiment-positive" | "chart-sentiment-negative";

/**
 * Every chart color role, plus `chart-other` for the folded Other slice and its kin.
 *
 * @public
 */
export type ChartRole =
  | ChartCategoricalRole
  | ChartSequentialRole
  | ChartDivergingRole
  | ChartSentimentRole
  | "chart-other";

/**
 * A scale, whose color follows the value. Root bins each value into the scale's 7 steps. A bar
 * paints its step, and a line or area paints a gradient along the value axis, so a line or area
 * takes a scale only where it draws its own values. On a stacked series, or under
 * `stackOffset="expand"`, `Chart.Line` and `Chart.Area` throw `scale-color-on-stack`.
 *
 * @public
 */
export type ChartScale = "chart-seq" | "chart-diverging";

/**
 * One side of a `ChartThresholdColor`: the role its values paint, and the label of its legend
 * entry.
 *
 * @public
 */
export type ChartThresholdSide = {
  /** The role every value on this side paints. */
  color: ChartRole;
  /** The visible text of this side's legend entry, such as "Above average". */
  label: string;
};

/**
 * A color that splits a series at one value, such as a spot price in one color above the
 * period's average and in another below it. A value above `threshold` paints `above.color`, and a
 * value at or below it paints `below.color`. A bar paints its side, and a line or an area paints a
 * gradient along the value axis with one hard stop at the threshold, so a riser changes color
 * where it crosses it. A threshold outside the drawn values paints the whole series in one side.
 *
 * The legend shows one entry per side, above first, each with the side's label and swatch, and a
 * legend toggle stays one per series. The tooltip row, the table header and the spoken text keep
 * the series' own `label`. Draw the same number as a `ReferenceLine` so the split reads.
 *
 * Like a scale, it follows the series' own values, so `Chart.Line` and `Chart.Area` throw
 * `scale-color-on-stack` on a stacked series or under `stackOffset="expand"`. A threshold that
 * is not a finite number throws `non-finite-threshold` in development, and production paints every
 * value in `below.color`. A `--chart-color-<key>` on Root paints both sides, as it paints every
 * step of a scale. Cartesian config only.
 *
 * @example
 * ```ts
 * const config = {
 *   price: {
 *     label: "Spot price",
 *     color: {
 *       threshold: average,
 *       below: { color: "chart-sentiment-positive", label: "Below average" },
 *       above: { color: "chart-sentiment-negative", label: "Above average" },
 *     },
 *   },
 * } as const satisfies ChartConfig;
 * ```
 *
 * @public
 */
export type ChartThresholdColor = {
  /** The value that splits the series, a finite number such as the period's average. */
  threshold: number;
  /** The paint and legend entry of the values at or below `threshold`. */
  below: ChartThresholdSide;
  /** The paint and legend entry of the values above `threshold`. */
  above: ChartThresholdSide;
};

/**
 * One role, a list of two or more roles, a scale or a threshold. A role list is a decorative
 * gradient that never follows the value. It runs along the category axis on lines and areas, from
 * the baseline to the tip on bars, along the bisector on slices and along the sweep on rings. Use a
 * scale when the color must follow the value in steps, or a threshold when it must change at one
 * value. No CSS string passes, so set `--chart-color-<key>` on Root for a color outside the
 * roles.
 *
 * @public
 */
export type ChartColor =
  | ChartRole
  | ChartScale
  | ChartThresholdColor
  | readonly [ChartRole, ChartRole, ...ChartRole[]];

/**
 * The roles a pie or radial category takes. A category is never favorable and has no sign.
 *
 * @public
 */
export type ChartPolarRole = ChartCategoricalRole | ChartSequentialRole | "chart-other";

/**
 * The color roles a gauge's fill, its zones and its other reading layers take: a categorical role,
 * or a sentiment role for a reading that is good or bad. Each reads against the surface at 3:1 or
 * more in every theme, which the dimmer track beneath the fill relies on.
 *
 * @public
 */
export type ChartGaugeRole = ChartCategoricalRole | ChartSentimentRole;

/**
 * One polar role or a list of two or more, which paints a gradient along the slice or the sweep.
 *
 * @public
 */
export type ChartPolarColor = ChartPolarRole | readonly [ChartPolarRole, ChartPolarRole, ...ChartPolarRole[]];

/**
 * A time label format, a preset or Intl date options. The zone has one owner, Root's `timeZone`
 * over the provider's, so this omits it.
 *
 * @public
 */
export type XFormat = TimePreset | Omit<Intl.DateTimeFormatOptions, "timeZone" | "timeZoneName">;

/**
 * The looks of a series' bars, which its config's `barVariant` names.
 *
 * @public
 */
export type ChartBarVariant =
  | "default"
  | "hatched"
  | "duotone"
  | "duotone-reverse"
  | "gradient"
  | "striped"
  | "blocks"
  | "expandable"
  | "isometric";

/**
 * What a chart knows about one series, or about one category in pie and radial charts.
 *
 * @template Icon - What `icon` takes: an element in React Fuse, an icon function in Fuse for Effect UI.
 * @public
 */
export type ChartSeriesConfig<Icon = unknown> = {
  /**
   * The name every legend item, tooltip row, table header, option and description uses, kept
   * verbatim. It names the series without its unit, because the table header and spoken text add
   * the unit from `format`. A `FormattedText` gives the series a separate spoken name, which options,
   * the description and the table read, while every visible control keeps `text`.
   */
  label: string | FormattedText;
  /**
   * A role, a decorative role list, a scale or a threshold. Pie and radial config takes
   * `ChartPolarColor`, and radar config takes no scale or threshold.
   */
  color: ChartColor;
  /**
   * The look of the series' bars, and of its legend swatches inside the chart, so the server draws
   * both alike. Defaults to "default". In a vertical chart with more than 100 domain slots a series
   * draws its bars as one path, which knows the "default" and "gradient" looks only, so every other
   * look draws the default one there, its swatches too, and warns `bar-variant-needs-html` in
   * development. A horizontal chart always draws separate bars. The tinted looks, which are
   * "hatched", "striped", "gradient", "duotone" and "duotone-reverse", fill most of a bar with a
   * pale tint of the series color, so a series relies on the bar's 1 px edge in the full color
   * and on the legend for its identity. Pair them with a Legend or a Table. It sets the bars' look
   * only: a Line takes its look and an Area its hatching as props. Cartesian config only.
   */
  barVariant?: ChartBarVariant;
  /** How the series' values print. In pie and radial charts it overrides Root's `valueFormat`. */
  format?: ValueFormat;
  /**
   * The series' icon. React Fuse takes an element such as `<Lightning />`, because a component type
   * would not cross Flight, and Fuse for Effect UI takes an icon function such as `Lightning`.
   */
  icon?: Icon;
  /** Series with the same stack id stack together. Cartesian config only. */
  stack?: string;
  /** How a missing reading draws. Defaults to "gap", and no option draws a missing reading as 0. */
  missing?: "gap" | "connect";
  /**
   * From this x on, the series draws as a projection. An x string on a time axis throws
   * `x-type-mismatch`. Cartesian config only.
   */
  projectedFrom?: ChartX;
  /**
   * The row column that holds each reading's `ChartQuality`. Write a missing reading as its
   * quality `"missing"`, with the value null or whatever the meter sent, because Fuse ignores the
   * value then. A null value with no quality column reads as missing inside the series' run of
   * readings too. Write the config `as const satisfies ChartConfig` so a misspelled literal fails the
   * type, because plain `satisfies` widens it.
   *
   * @example
   * ```ts
   * const rows = [
   *   { day: new Date("2025-10-04T22:00:00Z"), kwh: 12.4, kwhQuality: "measured" },
   *   { day: new Date("2025-10-05T22:00:00Z"), kwh: null, kwhQuality: "missing" },
   * ];
   * ```
   */
  qualityKey?: string;
  /**
   * The series' own resolution. It must be Root's `interval` or a coarser one that nests, and
   * Root's `interval` is the finest in the chart. Series at two resolutions share one `data` array
   * on Root's grid. A coarse series writes its value only on the rows at its own slot starts and
   * leaves it out of the others, and those gaps are not missing readings. Fuse never sums or
   * averages. Cartesian config only.
   *
   * @example
   * ```ts
   * // Root interval="quarter-hour". kwh sits on the :00 rows only.
   * const rows = [
   *   { start: new Date("2026-10-16T10:00:00Z"), price: 1.21, kwh: 0.35 },
   *   { start: new Date("2026-10-16T10:15:00Z"), price: 1.18 },
   * ];
   * const config = {
   *   price: { label: "Spotpris", color: "chart-2" },
   *   kwh: { label: "Forbruk", color: "chart-1", interval: "hour" },
   * } as const satisfies ChartConfig;
   * ```
   */
  interval?: Interval;
};

/**
 * Every series of a chart, keyed by the number column it reads, or every category of a pie or
 * radial chart, keyed by category value.
 *
 * @template Icon - What each series' `icon` takes.
 * @public
 */
export type ChartConfig<Icon = unknown> = { readonly [key: string]: ChartSeriesConfig<Icon> };

/**
 * The gestures that change the selected series. A data update never reports one.
 *
 * @public
 */
export type ChartSelectionChangeReason = "legend" | "plot" | "keyboard";

/**
 * Every chart needs a name. Exactly one of the two is required, because with both the label would
 * be dead text.
 *
 * @public
 */
export type ChartAccessibleName =
  | {
      /** The chart's name. Pass this or `aria-labelledby`, never both. */
      "aria-label": string;
      /** The id of the element that names the chart. Pass this or `aria-label`, never both. */
      "aria-labelledby"?: never;
    }
  | {
      /** The id of the element that names the chart. Pass this or `aria-label`, never both. */
      "aria-labelledby": string;
      /** The chart's name. Pass this or `aria-labelledby`, never both. */
      "aria-label"?: never;
    };

/**
 * The active point that `useChartPoint` returns.
 *
 * @public
 */
export type ChartPoint = {
  /** The slot or slice index. */
  readonly index: number;
  /** A category string, the slot start as a `Date` on a time axis, or the number on a linear axis. */
  readonly x: string | number | Date;
  /** The slot's or category's label. */
  readonly label: FormattedText;
  /**
   * The focused or nearest series in cartesian and radar charts, or the active slice or ring in pie
   * and radial charts. It is null under "all series" focus and on the Other slice.
   */
  readonly key: string | null;
  /**
   * Each config key's reading at the point. A key that is pending or missing there reports null. A
   * pie's folded category keeps its own reading, and Other, which names no config key, has none.
   */
  readonly values: Readonly<Record<string, number | null>>;
  /**
   * Each config key's quality at the point, decided per series. A missing reading reports
   * "missing", and a key that is pending there has no entry.
   */
  readonly quality: Readonly<Record<string, ChartQuality>>;
};

/**
 * The entrance wipe origins a consumer writes as `data-intro` on `Chart.Root`. They are physical,
 * because time runs left to right under `dir="rtl"` too. The entrance plays once, when the plot
 * first comes into view. "none" turns it off.
 *
 * @public
 */
export type ChartIntro = "left" | "right" | "center" | "edges" | "none";

/**
 * The cycle a clock dial runs once around: a day from midnight, an ISO week from Monday 00:00, or a
 * year from January 1, in Root's zone.
 *
 * @public
 */
export type ChartClockCycle = "day" | "week" | "year";

/**
 * The intervals that nest in a clock cycle: quarter-hours or hours around a day, hours or days
 * around a week, and hours, days or months around a year. A week never nests in a year.
 *
 * @template TCycle - The dial's cycle.
 * @public
 */
export type ChartClockInterval<TCycle extends ChartClockCycle> = TCycle extends "day"
  ? "quarter-hour" | "hour"
  : TCycle extends "week"
    ? "hour" | "day"
    : "hour" | "day" | "month";

/**
 * d3-shape curves. "monotone" stays monotone along the category axis, so it is monotoneX when time
 * runs along x and monotoneY under `orientation="horizontal"`. "monotone-y" is d3's monotoneY,
 * monotone along screen y in either orientation.
 *
 * @public
 */
export type ChartCurve =
  | "linear"
  | "monotone"
  | "monotone-y"
  | "natural"
  | "step"
  | "step-before"
  | "step-after"
  | "bump"
  | "basis";

/**
 * The curves `ScatterChart.Line` takes: `ChartCurve` without `"monotone-y"`, which has no meaning over
 * an x-sorted series.
 *
 * @public
 */
export type ScatterCurve = Exclude<ChartCurve, "monotone-y">;

/**
 * The datum a part draws when nothing is active, which is the first or last reading of its series,
 * the lowest or highest, or the slot that contains Root's `now`.
 *
 * @public
 */
export type ChartFallback = "first" | "last" | "min" | "max" | "now";

/**
 * The slots a part draws, picked by a `ChartFallback` keyword or by the slots containing these x
 * values. An x string on a time axis throws `x-type-mismatch`. Ties for "min" and "max" select every
 * tied slot.
 *
 * @public
 */
export type ChartDatum = ChartFallback | { readonly x: ChartX | readonly ChartX[] };

/**
 * The plot background patterns.
 *
 * @public
 */
export type ChartBackgroundPattern =
  | "dots"
  | "grid"
  | "cross-hatch"
  | "diagonal-lines"
  | "plus"
  | "falling-triangles"
  | "4-pointed-star"
  | "tiny-checkers"
  | "overlapping-circles"
  | "wiggle-lines"
  | "bubbles";

/**
 * The tone of a reference line or area.
 *
 * @public
 */
export type ChartTone = "default" | "muted" | "error";
