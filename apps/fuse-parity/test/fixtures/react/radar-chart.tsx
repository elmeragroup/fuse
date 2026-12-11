import type { ReactElement } from "react";

import { RadarChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { RADAR_CONFIG, RADAR_LABEL, RADAR_ROWS } from "../effect/radar-chart";
import type { RadarChartFixtureOptions } from "../effect/radar-chart";
import { renderIn } from "../render-in";

// React Fuse drawing the RadarChart of `../effect/radar-chart.ts`.

function RadarChartBody({ state }: RadarChartFixtureOptions): ReactElement {
  switch (state) {
    case "readouts":
      return (
        <>
          <RadarChart.Line dataKey="now" />
          <RadarChart.Legend />
          <RadarChart.Table />
        </>
      );
    case "tooltip":
      return (
        <>
          <RadarChart.Grid />
          <RadarChart.Line dataKey="now" />
          <RadarChart.ActiveDot dataKey="now" />
          <RadarChart.Tooltip />
        </>
      );
    default:
      return (
        <>
          <RadarChart.Grid variant="circle" />
          <RadarChart.AngleAxis />
          <RadarChart.RadiusAxis />
          <RadarChart.Area dataKey="now" />
          <RadarChart.Line dataKey="now" />
          <RadarChart.Line dataKey="last" variant="quiet" />
          <RadarChart.Dots dataKey="now" variant="ring" />
        </>
      );
  }
}

function RadarChartOracle({ state }: RadarChartFixtureOptions): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <div style={{ width: 320 }}>
        <RadarChart.Root
          aria-label={RADAR_LABEL}
          data={RADAR_ROWS}
          config={RADAR_CONFIG}
          nameKey="area"
          defaultActiveName={state === "tooltip" ? "Bath" : undefined}
          data-intro="none">
          <RadarChartBody state={state} />
        </RadarChart.Root>
      </div>
    </LocaleProvider>
  );
}

/**
 * Renders React Fuse's RadarChart, as `mountRadarChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderRadarChartOracle = (options: RadarChartFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<RadarChartOracle {...options} />, theme);
