"use client";

import { useMemo } from "react";
import type { ReactElement, ReactNode } from "react";

import { colorFamilyError, nonFiniteThresholds } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { nextSlotStart, slotStart } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import type { Interval } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { buildCartesianModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import { intervalNests } from "@elmeragroup/fuse-core/components/chart/layout/coarse-slots";
import {
  ChartCompositionError,
  ChartDataError,
  DATA_MESSAGES,
  dataMessage,
  isChartDevelopment,
  issueRecords,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { IssueRecord } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { sameItems as sameList } from "@elmeragroup/fuse-core/components/chart/layout/same-items";
import { instantOf } from "@elmeragroup/fuse-core/components/chart/layout/x-domain";

import { useLocale } from "../../intl/locale-context";
import { clockModel } from "./chart-polar-clock";
import { PolarRoot } from "./chart-polar-root";
import { sameConfig, sameShallow, useSteady } from "./chart-steady";
import type {
  ChartAccessibleName,
  ChartClockCycle,
  ChartClockFieldCheck,
  ChartClockInterval,
  ChartConfig,
  ChartFigureProps,
  ChartInstant,
  ChartKeyOf,
  ChartPeriod,
  ChartRow,
  ChartRowOf,
  ChartSelectionProps,
  ChartSeriesConfigCheck,
  ChartXValue,
  XFormat,
} from "./chart-types";

/**
 * Props for `ClockChart.Root`, the root of clock charts, one cycle round a calendar dial.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The instant column, inferred from `xKey`.
 * @template TCycle - The dial's cycle, inferred from `cycle`.
 * @beta
 */
export type ClockChartRootProps<
  TRow extends ChartRowOf<TRow> = ChartRow,
  TConfig extends ChartConfig = ChartConfig,
  TXKey extends ChartKeyOf<TRow, ChartInstant> = ChartKeyOf<TRow, ChartInstant>,
  TCycle extends ChartClockCycle = ChartClockCycle,
> = ChartAccessibleName &
  ChartFigureProps &
  ChartSelectionProps<keyof TConfig & string> & {
    /**
     * The rows, one per slot. A row outside the period throws `row-outside-period` in development.
     * With no reading the chart shows `Empty` and has no tab stop. A server component can render
     * the chart when every prop is plain data.
     */
    data: readonly TRow[];
    /**
     * Keyed by series, as in `Chart.Root`, with its cartesian fields: `stack`, a series `interval`
     * that nests in the cycle, `projectedFrom`, `qualityKey`, `missing` and a threshold `color`.
     * Its `barVariant` is "default" or "gradient". A threshold color paints each wedge by its own
     * value's side. Add a dashed `ReferenceLine` at the threshold to draw the ring the colors
     * split at.
     */
    config: TConfig & ChartSeriesConfigCheck<TConfig, TRow> & ChartClockFieldCheck<TConfig, TCycle>;
    /** The instant column. Each row starts a slot. */
    xKey: TXKey;
    /**
     * The dial: a day from midnight, an ISO week from Monday 00:00 or a year from 1 January, in
     * Root's zone, whose start sits at 12 o'clock. Every slot takes an equal angle, so a 25-hour day
     * draws 25 equal slots.
     */
    cycle: TCycle;
    /** The slot length, which nests in the cycle. */
    interval: ChartClockInterval<TCycle>;
    /**
     * Exactly one cycle. Defaults to the cycle that holds `now`, else the first row's. A live
     * feed filters its rows on the cycle, since a row outside it throws in development.
     */
    period?: ChartPeriod;
    /**
     * The current instant, which sets Now's hand, the pending readings after it and
     * `fallback="now"`. A live day draws up to `now`.
     */
    now?: ChartInstant;
    /** The IANA zone of the data's market. Defaults to the LocaleProvider's zone. */
    timeZone?: string;
    /** The slot label format of options, tooltips and the table. */
    xFormat?: XFormat;
    /**
     * How the series of a stack id add up. `diverging` stacks negative values apart from positive
     * ones. `expand` scales each slot's stack to a total of 1, so each part reads as its share.
     */
    stackOffset?: "diverging" | "expand";
    /**
     * `zero` puts 0 in the radius domain, and `none` fits the data. A Column or an Area under
     * `none` throws `baseline-required`, since each draws its value as the length from 0. A Line
     * draws under either.
     */
    yBaseline?: "zero" | "none";
    /** Values the radius domain must hold, such as a threshold. */
    yInclude?: readonly number[];
    /** The hole's radius as a share of the dial's, where the domain's minimum sits. */
    innerRadius?: number;
    /**
     * How a value's radius grows. `radial` keeps area true, so a ring twice the value covers twice
     * the area, and `linear` keeps radius true. Use `linear` for a value that reads as a length,
     * such as a price, so a negative value hangs inward from the zero ring.
     */
    radiusScale?: "radial" | "linear";
    /**
     * The slot that is active before any pointer or key moves. Root reads the x once, at mount. If
     * the dial has no slot at that x yet, the slot turns active when the dial first has one, unless
     * a reader has already moved the active slot. A dial with `now` or `period` can have the slot
     * while its rows are still empty. While the slot is active by default, `ClockChart.Tooltip`
     * opens only while enough of the plot shows. The plot's room is the overlap of the viewport and
     * the padding box of each ancestor that clips its overflow. Fuse caps the room's width and
     * height at the plot's, and the plot must show at least half of each. The rule ends when a
     * reader takes over: a pointer pick, keyboard focus on the plot, even with the same slot still
     * active, or a pin.
     */
    defaultActiveX?: ChartXValue<TRow[TXKey]>;
    /**
     * "none" turns off the entrance, in which each slot rises from its base as a clockwise wedge
     * opens the first time the chart comes into view.
     */
    "data-intro"?: "none";
    /** "past" fades the Column wedges whose slot ended before `now`. */
    "data-fade"?: "past";
    /** Replaces the generated description verbatim. */
    description?: string;
    /**
     * The chart's parts. Root never inspects them. The plot is one tab stop. Hover a slot, or focus
     * the chart and use the arrow keys, to read it. ArrowLeft and ArrowRight step one slot and wrap
     * round the dial, PageUp and PageDown jump one label unit, six hours round a day, a day round a
     * week and a month round a year, and ArrowUp and ArrowDown move between series. On a touch
     * screen a drag that starts on the dial scrubs round it, a tap pins the tooltip, and a second
     * tap on the same slot releases it.
     */
    children?: ReactNode;
  };

/** The cycles each interval nests in, and the zone a dial needs. */
function assertDial(
  cycle: ChartClockCycle,
  interval: Interval,
  config: ChartConfig,
  timeZone: string | undefined
): asserts timeZone is string {
  if (timeZone === undefined) {
    throw new ChartCompositionError(
      "ClockChart.Root",
      "time-axis-without-zone",
      'draws a dial with no time zone. Pass timeZone on the Root or on LocaleProvider, the IANA zone of the data\'s market, such as "Europe/Oslo".'
    );
  }
  const nests = (unit: string): boolean =>
    (cycle === "day" && (unit === "quarter-hour" || unit === "hour")) ||
    (cycle === "week" && (unit === "hour" || unit === "day")) ||
    (cycle === "year" && (unit === "hour" || unit === "day" || unit === "month"));
  if (!nests(interval)) {
    throw new ChartCompositionError(
      "ClockChart.Root",
      "interval-not-nested",
      `has interval ${JSON.stringify(interval)}, which does not nest the ${JSON.stringify(cycle)} cycle. A day takes quarter-hours or hours, a week hours or days, and a year hours, days or months.`
    );
  }
  for (const [key, entry] of Object.entries(config)) {
    const own = entry.interval;
    if (own === undefined) continue;
    if (!nests(own) || !intervalNests(interval, own)) {
      throw new ChartCompositionError(
        "ClockChart.Root",
        "interval-not-nested",
        `has config ${JSON.stringify(key)} interval ${JSON.stringify(own)}, which does not nest Root's ${JSON.stringify(interval)} inside the ${JSON.stringify(cycle)} cycle.`
      );
    }
  }
}

/**
 * The root of clock charts, which draw one cycle of a time series round a calendar dial: a day, a
 * week or a year from 12 o'clock, every slot an equal angle.
 *
 * @template TRow - The row type, inferred from `data`.
 * @template TConfig - The config, inferred with its literal keys.
 * @template TXKey - The instant column, inferred from `xKey`.
 * @template TCycle - The dial's cycle, inferred from `cycle`.
 * @beta
 */
export function ClockChartRoot<
  TRow extends ChartRowOf<TRow>,
  const TConfig extends ChartConfig,
  TXKey extends ChartKeyOf<TRow, ChartInstant>,
  const TCycle extends ChartClockCycle,
>({
  data,
  config,
  xKey,
  cycle,
  interval,
  period,
  now,
  timeZone: ownZone,
  xFormat,
  stackOffset = "diverging",
  yBaseline = "zero",
  yInclude,
  innerRadius = 0.3,
  radiusScale = "radial",
  defaultActiveX,
  selectedKey,
  defaultSelectedKey,
  onSelectedKeyChange,
  description,
  children,
  ...figure
}: ClockChartRootProps<TRow, TConfig, TXKey, TCycle>): ReactElement {
  const { locale, timeZone: providerZone } = useLocale();
  const timeZone = ownZone ?? providerZone;
  assertDial(cycle, interval, config, timeZone);
  const steadyConfig = useSteady<ChartConfig>(config, sameConfig);
  const include = useSteady(yInclude, sameList);
  const steadyPeriod = useSteady(period, sameList);
  // An inline xFormat object that names the same options is no change either.
  const steadyFormat = useSteady(xFormat, sameShallow);
  const colorError = useMemo(
    () => colorFamilyError("ClockChart.Root", steadyConfig, Object.keys(steadyConfig)),
    [steadyConfig]
  );
  if (colorError !== null) throw colorError;
  const name = "aria-label" in figure ? figure["aria-label"] : undefined;
  const nowInstant = now === undefined ? undefined : instantOf(now);
  // The cycle that holds `now`, else the first row's, from its local start to the next cycle's.
  const firstX = data[0]?.[xKey];
  const anchor = nowInstant ?? (firstX === undefined ? undefined : instantOf(firstX));
  const cycleStart =
    anchor === undefined || Number.isNaN(anchor) ? undefined : slotStart(anchor, cycle, timeZone);
  const window: readonly [number, number] | undefined =
    steadyPeriod !== undefined
      ? [instantOf(steadyPeriod[0]), instantOf(steadyPeriod[1])]
      : cycleStart === undefined
        ? undefined
        : [cycleStart, nextSlotStart(cycleStart, cycle, timeZone)];
  const windowStart = window?.[0];
  const windowEnd = window?.[1];
  const model = useMemo(() => {
    const issues: IssueRecord[] = [];
    const series = buildCartesianModel({
      rows: data,
      series: Object.entries(steadyConfig).map(
        ([key, entry]) =>
          [
            key,
            {
              stack: entry.stack,
              qualityKey: entry.qualityKey,
              projectedFrom: entry.projectedFrom,
              interval: entry.interval,
            },
          ] as const
      ),
      xKey,
      time: {
        interval,
        timeZone,
        period: windowStart === undefined || windowEnd === undefined ? undefined : [windowStart, windowEnd],
        now: nowInstant,
      },
      stackOffset,
      baseline: yBaseline,
      include: include ?? [],
    });
    const records = issueRecords("ClockChart.Root", series.issues, (issue, count) =>
      dataMessage(issue, series.rowAt, count)
    );
    // A loop appends, since a spread of many records overflows the stack.
    for (const record of records) issues.push(record);
    for (const key of nonFiniteThresholds(steadyConfig)) {
      const message = `${DATA_MESSAGES["non-finite-threshold"]} Series ${JSON.stringify(key)}.`;
      if (isChartDevelopment()) throw new ChartDataError("ClockChart.Root", "non-finite-threshold", message);
      issues.push({ rule: "non-finite-threshold", subject: key, message: `ClockChart.Root ${message}` });
    }
    return clockModel({
      model: series,
      config: steadyConfig,
      rows: data,
      locale,
      timeZone,
      cycle,
      inner: Math.min(0.9, Math.max(0, innerRadius)),
      scale: radiusScale,
      now: nowInstant,
      xFormat: steadyFormat,
      name,
      issues,
      stackOffset,
      baseline: yBaseline,
    });
  }, [
    data,
    steadyConfig,
    xKey,
    interval,
    timeZone,
    windowStart,
    windowEnd,
    nowInstant,
    stackOffset,
    yBaseline,
    include,
    locale,
    cycle,
    innerRadius,
    radiusScale,
    steadyFormat,
    name,
  ]);
  return (
    <PolarRoot
      model={model}
      figure={figure}
      resolveDefault={(current) =>
        defaultActiveX === undefined || current.drawing.kind !== "clock"
          ? -1
          : // SAFETY: defaultActiveX is a ChartXValue of the instant column, a Date or epoch milliseconds.
            current.drawing.clock.slotOf(defaultActiveX as ChartInstant)
      }
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectedKeyChange={onSelectedKeyChange}
      labelOf={(key) => seriesLabel({ config: steadyConfig }, key).text}
      description={description}
      locale={locale}>
      {children}
    </PolarRoot>
  );
}

Object.assign(ClockChartRoot, { displayName: "ClockChart.Root" });
