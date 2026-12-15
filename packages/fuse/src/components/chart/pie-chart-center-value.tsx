"use client";

/**
 * The numbers in a pie's or radial chart's hole. Each prints the active slice's or ring's number,
 * or with nothing active the chart's own, the total, a gauge's share of its maximum, or the
 * maximum. A part with nothing to print renders an empty element, so the text around it still lays
 * out. The numbers roll their digits.
 */
import type { ReactElement } from "react";

import { shareDigits, shareText } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ActiveSource } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { formatValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import type { ValueRun } from "@elmeragroup/fuse-core/components/chart/format/value-format";

import { useLocale } from "../../intl/locale-context";
import { ChartDigitRoll } from "./chart-digit-roll";
import type { ChartFractionDigits, ChartLayerProps, ValueFormat } from "./chart-types";
import { ChartValueRun } from "./chart-value-run";
import { useCenterItem } from "./pie-chart-center";

/**
 * Props for `PieChart.CenterValue`, a closed part.
 *
 * @public
 */
export type PieChartCenterValueProps = ChartLayerProps & {
  /**
   * The value format. Defaults to the category's config `format`, then Root's `valueFormat`. The
   * part prints the active slice's or ring's value, and with nothing active the total, or nothing
   * when the categories' formats differ.
   */
  format?: ValueFormat;
};

/**
 * Props for `PieChart.CenterShare`, a closed part.
 *
 * @public
 */
export type PieChartCenterShareProps = ChartLayerProps & {
  /**
   * The percentage digits. The part prints the active slice's share of the total, or the active
   * ring's share of its maximum. With nothing active a gauge pie prints its total over `max`, and a
   * radial chart its sum over the sum of its maxima when every ring shares one format.
   */
  format?: ChartFractionDigits;
};

/**
 * Props for `PieChart.CenterMax`, a closed part.
 *
 * @public
 */
export type PieChartCenterMaxProps = ChartLayerProps & {
  /**
   * The maximum's format. Defaults to the value's format. The part prints a gauge pie's `max`,
   * or the active ring's `max` or `maxKey` value, and with nothing active a radial chart's sum of
   * maxima when every ring shares one format.
   */
  format?: ValueFormat;
};

/** A value as its number, whose digits roll, and the unit text around it. */
function RollingValue({
  run,
  step,
  keySteps,
  source,
}: {
  readonly run: ValueRun;
  readonly step: number | null;
  readonly keySteps: number;
  readonly source: ActiveSource | null;
}): ReactElement {
  return (
    <ChartValueRun
      run={run}
      number={<ChartDigitRoll text={run.number} step={step} keySteps={keySteps} source={source} />}
    />
  );
}

/**
 * The active slice's or ring's value. With nothing active, the total, or nothing when the
 * categories' formats differ, because a sum of kWh and kr means nothing. Its digits roll from one
 * value to the next, and count up as the marks sweep in.
 *
 * @public
 */
export function PieChartCenterValue({ format, className, style }: PieChartCenterValueProps): ReactElement {
  const { center, active, keySteps, source } = useCenterItem("PieChart.CenterValue");
  const { locale } = useLocale();
  let run: ValueRun | null = null;
  if (center !== null && active !== null) {
    const value = center.value(active);
    run =
      value === null
        ? { before: "", number: CHART_STRINGS[locale].missing, after: "" }
        : formatValueRun(locale, value, format ?? center.format(active), "full");
  } else if (center?.total) {
    run = formatValueRun(locale, center.total.value, format ?? center.total.format, "full");
  }
  return (
    <span data-slot="pie-chart-center-value" className={className} style={style}>
      {run === null ? null : <RollingValue run={run} step={active} keySteps={keySteps} source={source} />}
    </span>
  );
}

/**
 * The active slice's or ring's share as a percentage. A slice's share is over the absolute total of
 * the slices, the number its label, legend and tooltip print, since the slices' shares round
 * together and sum to 100 %. A ring's share is over its own maximum. With nothing active, a gauge
 * pie prints its total over `max`, and a radial chart the sum of its values over the sum of its
 * maxima when every ring shares one format. Otherwise it renders an empty element.
 *
 * @public
 */
export function PieChartCenterShare({ format, className, style }: PieChartCenterShareProps): ReactElement {
  const { center, active, keySteps, source } = useCenterItem("PieChart.CenterShare");
  const { locale } = useLocale();
  const digits = shareDigits(format);
  const share =
    center === null
      ? undefined
      : active === null
        ? (center.totalShare(digits) ?? undefined)
        : center.share(active, digits);
  return (
    <span data-slot="pie-chart-center-share" className={className} style={style}>
      {share === undefined ? null : (
        <ChartDigitRoll
          text={shareText(locale, share, format)}
          step={active}
          keySteps={keySteps}
          source={source}
        />
      )}
    </span>
  );
}

/**
 * The maximum the value fills: a gauge pie's `max`, or the active ring's `max` or `maxKey` value.
 * With nothing active, a radial chart prints the sum of its maxima when every ring shares one
 * format. It renders an empty element without a maximum. A maximum is a value, not a share, so it
 * prints through the value format and never rounds with a share set. `CenterValue`, a `CenterLabel`
 * reading "av" and `CenterMax` give "3,9 av 5 kWh".
 *
 * @public
 */
export function PieChartCenterMax({ format, className, style }: PieChartCenterMaxProps): ReactElement {
  const { center, active, keySteps, source } = useCenterItem("PieChart.CenterMax");
  const { locale } = useLocale();
  const max = center === null ? null : active === null ? center.totalMax : center.max(active);
  const shown =
    format ??
    (center === null
      ? {}
      : active === null
        ? (center.total?.format ?? center.format(0))
        : center.format(active));
  return (
    <span data-slot="pie-chart-center-max" className={className} style={style}>
      {max === null ? null : (
        <RollingValue
          run={formatValueRun(locale, max, shown, "full")}
          step={active}
          keySteps={keySteps}
          source={source}
        />
      )}
    </span>
  );
}

Object.assign(PieChartCenterValue, { displayName: "PieChart.CenterValue" });
Object.assign(PieChartCenterShare, { displayName: "PieChart.CenterShare" });
Object.assign(PieChartCenterMax, { displayName: "PieChart.CenterMax" });
