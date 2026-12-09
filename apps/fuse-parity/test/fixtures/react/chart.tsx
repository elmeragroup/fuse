import type { ReactElement } from "react";

import { BarChart, LineChart } from "@elmeragroup/fuse/chart";
import "@elmeragroup/fuse/chart.css";
import { LocaleProvider } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { CHART_CONFIG, CHART_DEFAULT_X, CHART_ROWS } from "../effect/chart";
import type { ChartFixtureOptions } from "../effect/chart";
import { renderIn } from "../render-in";

// React Fuse drawing the charts of `../effect/chart.ts`.

const STYLE = { width: "32rem", height: "16rem" };

function ChartOracle({ demo }: ChartFixtureOptions): ReactElement {
  return <div style={{ paddingTop: "8rem" }}>{demo === "bar" ? <BarOracle /> : <LineOracle />}</div>;
}

function BarOracle(): ReactElement {
  return (
    <BarChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      style={STYLE}
      aria-label="Day and night consumption per month">
      <BarChart.YAxis />
      <BarChart.XAxis />
      <BarChart.BarGroup series={["day", "night"]}>
        <BarChart.Bar dataKey="day" />
        <BarChart.Bar dataKey="night" />
      </BarChart.BarGroup>
      <BarChart.Legend />
      <BarChart.Tooltip />
      <BarChart.Table />
    </BarChart.Root>
  );
}

function LineOracle(): ReactElement {
  return (
    <LineChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      defaultActiveX={CHART_DEFAULT_X}
      style={STYLE}
      aria-label="Day consumption per month">
      <LineChart.YAxis />
      <LineChart.XAxis />
      <LineChart.Line dataKey="day" />
      <LineChart.Crosshair variant="line" />
      <LineChart.ActiveDot dataKey="day" />
      <LineChart.Tooltip />
    </LineChart.Root>
  );
}

/**
 * Renders React Fuse's charts, as `mountChart` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderChartOracle = (options: ChartFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <LocaleProvider locale="en-US">
      <ChartOracle {...options} />
    </LocaleProvider>,
    theme
  );
