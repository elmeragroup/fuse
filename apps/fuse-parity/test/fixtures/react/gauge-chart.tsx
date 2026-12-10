import type { ReactElement } from "react";

import { GaugeChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { GAUGE_FORMAT, GAUGE_LABEL, gaugeValue } from "../effect/gauge-chart";
import type { GaugeChartFixtureOptions } from "../effect/gauge-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the GaugeChart of `../effect/gauge-chart.ts`.

function GaugeChartBody({ state }: GaugeChartFixtureOptions): ReactElement {
  switch (state) {
    case "solid":
      return (
        <>
          <GaugeChart.Zone from={4} to={5} color="chart-sentiment-negative" />
          <GaugeChart.ProgressRing color="chart-2" />
          <GaugeChart.Track variant="solid" />
          <GaugeChart.Glow />
          <GaugeChart.Fill />
          <GaugeChart.Center>
            <GaugeChart.CenterValue />
            <GaugeChart.CenterLabel>this hour</GaugeChart.CenterLabel>
          </GaugeChart.Center>
        </>
      );
    case "sector":
      return (
        <>
          <GaugeChart.Ruler variant="outside" />
          <GaugeChart.Sector variant="radial" />
          <GaugeChart.Dots variant="fade" rings={3} />
          <GaugeChart.Needle variant="triangle" />
        </>
      );
    case "empty":
      return (
        <>
          <GaugeChart.Track />
          <GaugeChart.Empty />
        </>
      );
    default:
      return (
        <>
          <GaugeChart.Track />
          <GaugeChart.Fill />
          <GaugeChart.Ruler />
          <GaugeChart.Needle />
          <GaugeChart.Center>
            <GaugeChart.CenterValue />
          </GaugeChart.Center>
        </>
      );
  }
}

function GaugeChartOracle({ state }: GaugeChartFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 280 }}>
        <GaugeChart.Root
          aria-label={GAUGE_LABEL}
          value={gaugeValue(state)}
          max={5}
          valueFormat={GAUGE_FORMAT}
          data-intro="none">
          <GaugeChartBody state={state} />
        </GaugeChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's GaugeChart, as `mountGaugeChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderGaugeChartOracle = (options: GaugeChartFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<GaugeChartOracle {...options} />, theme);
