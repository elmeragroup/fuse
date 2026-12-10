// The clock's model: the dial's checks and the series model, kept by rows and inputs.
import { colorFamilyError, nonFiniteThresholds } from "@elmeragroup/fuse-core/components/chart/chart-paint";
import { clockModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-clock";
import type { SeriesModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { ChartClockCycle, ChartRowOf } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { nextSlotStart, slotStart } from "@elmeragroup/fuse-core/components/chart/format/time-format";
import { buildCartesianModel } from "@elmeragroup/fuse-core/components/chart/layout/cartesian-model";
import {
  ChartDataError,
  DATA_MESSAGES,
  dataMessage,
  isChartDevelopment,
  issueRecords,
} from "@elmeragroup/fuse-core/components/chart/layout/errors";
import type { IssueRecord } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { assertDial } from "@elmeragroup/fuse-core/components/chart/layout/root-rules";
import { instantOf } from "@elmeragroup/fuse-core/components/chart/layout/x-domain";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import type { ChartConfig } from "./chart-config";
import type { ClockChartProps } from "./clock-chart-types";
import { createKeptModels } from "./polar-item-parts";

/** The clock models this family keeps, by rows and inputs. */
const keptClocks = createKeptModels<SeriesModel>();

/**
 * The clock's model, the same object for the same rows and inputs.
 *
 * @throws {ChartCompositionError} The dial's and the series model's errors for its rows and config.
 * @throws {ChartDataError} `non-finite-threshold` in development.
 */
export const clockModelOf = <Row extends ChartRowOf<Row>, C extends ChartConfig, Cy extends ChartClockCycle>(
  props: ClockChartProps<Row, C, Cy>,
  locale: SupportedLocale,
  providerZone: string | undefined,
  name: string | undefined
): SeriesModel => {
  const { data, config, xKey, cycle, interval, period, now, xFormat } = props;
  const stackOffset = props.stackOffset ?? "diverging";
  const yBaseline = props.yBaseline ?? "zero";
  const timeZone = props.timeZone ?? providerZone;
  assertDial(cycle, interval, config, timeZone);
  const colorError = colorFamilyError("ClockChart.Root", config, Object.keys(config));
  if (colorError !== null) throw colorError;
  const nowInstant = now === undefined ? undefined : instantOf(now);
  const key = JSON.stringify([
    config,
    xKey,
    cycle,
    interval,
    period?.map(instantOf),
    nowInstant,
    timeZone,
    xFormat,
    stackOffset,
    yBaseline,
    props.yInclude,
    props.innerRadius,
    props.radiusScale,
    locale,
    name,
  ]);
  return keptClocks(data, key, config, () => {
    // The cycle that holds `now`, else the first row's, from its local start to the next cycle's.
    const firstX = data[0]?.[xKey];
    const anchor = nowInstant ?? (firstX === undefined ? undefined : instantOf(firstX));
    const cycleStart =
      anchor === undefined || Number.isNaN(anchor) ? undefined : slotStart(anchor, cycle, timeZone);
    const window: readonly [number, number] | undefined =
      period !== undefined
        ? [instantOf(period[0]), instantOf(period[1])]
        : cycleStart === undefined
          ? undefined
          : [cycleStart, nextSlotStart(cycleStart, cycle, timeZone)];
    const issues: IssueRecord[] = [];
    const series = buildCartesianModel({
      rows: data,
      series: Object.entries(config).map(
        ([name, entry]) =>
          [
            name,
            {
              stack: entry.stack,
              qualityKey: entry.qualityKey,
              projectedFrom: entry.projectedFrom,
              interval: entry.interval,
            },
          ] as const
      ),
      xKey,
      time: { interval, timeZone, period: window, now: nowInstant },
      stackOffset,
      baseline: yBaseline,
      include: props.yInclude ?? [],
    });
    const records = issueRecords("ClockChart.Root", series.issues, (issue, count) =>
      dataMessage(issue, series.rowAt, count)
    );
    // A loop appends, since a spread of many records overflows the stack.
    for (const record of records) issues.push(record);
    for (const threshold of nonFiniteThresholds(config)) {
      const message = `${DATA_MESSAGES["non-finite-threshold"]} Series ${JSON.stringify(threshold)}.`;
      if (isChartDevelopment()) throw new ChartDataError("ClockChart.Root", "non-finite-threshold", message);
      issues.push({
        rule: "non-finite-threshold",
        subject: threshold,
        message: `ClockChart.Root ${message}`,
      });
    }
    return clockModel({
      model: series,
      config,
      rows: data,
      locale,
      timeZone,
      cycle,
      inner: Math.min(0.9, Math.max(0, props.innerRadius ?? 0.3)),
      scale: props.radiusScale ?? "radial",
      now: nowInstant,
      xFormat,
      name,
      issues,
      stackOffset,
      baseline: yBaseline,
    });
  });
};
