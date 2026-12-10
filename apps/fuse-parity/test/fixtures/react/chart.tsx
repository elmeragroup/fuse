import type { ReactElement } from "react";

import { AreaChart, BarChart, LineChart } from "@elmeragroup/fuse/chart";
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
  return (
    <div style={{ paddingTop: "8rem" }}>
      {demo === "bar" ? (
        <BarOracle />
      ) : demo === "area" ? (
        <AreaOracle />
      ) : demo === "points" ? (
        <PointsOracle />
      ) : demo === "references" ? (
        <ReferencesOracle />
      ) : demo === "figure" ? (
        <FigureOracle />
      ) : demo === "empty" ? (
        <EmptyOracle />
      ) : demo === "skeleton" ? (
        <LineChart.Skeleton style={STYLE} />
      ) : (
        <LineOracle />
      )}
    </div>
  );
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
      <LineChart.Crosshair variant="line">
        <LineChart.SlotLabel />
      </LineChart.Crosshair>
      <LineChart.ActiveDot dataKey="day" />
      <LineChart.Tooltip />
    </LineChart.Root>
  );
}

function AreaOracle(): ReactElement {
  return (
    <AreaChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      defaultActiveX={CHART_DEFAULT_X}
      style={STYLE}
      aria-label="Day and night consumption per month">
      <AreaChart.YAxis />
      <AreaChart.XAxis />
      <AreaChart.Area dataKey="day" />
      <AreaChart.Area dataKey="night" variant="dotted" />
      <AreaChart.ActiveDot dataKey="night" />
    </AreaChart.Root>
  );
}

function PointsOracle(): ReactElement {
  return (
    <LineChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      style={STYLE}
      aria-label="Day consumption per month">
      <LineChart.Grid orientation="both" variant="dashed" />
      <LineChart.YAxis />
      <LineChart.XAxis />
      <LineChart.Line dataKey="day" />
      <LineChart.Dots dataKey="day" variant="ring" />
      <LineChart.Marker dataKey="day" at="min">
        <LineChart.ValueLabel />
      </LineChart.Marker>
    </LineChart.Root>
  );
}

function ReferencesOracle(): ReactElement {
  return (
    <BarChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      style={STYLE}
      aria-label="Day consumption per month">
      <BarChart.YAxis />
      <BarChart.XAxis />
      <BarChart.Bar dataKey="day" />
      <BarChart.ReferenceLine y={1000} label="Cap" />
      <BarChart.ReferenceLine y={1050} label="Cap {value}" variant="dashed" tone="muted" />
      <BarChart.ReferenceArea x1="Feb" x2="Mar" label="Winter" tone="error" />
      <BarChart.ActiveValue dataKey="day" />
      <BarChart.ActiveValueLine dataKey="day">
        <BarChart.ValueLabel />
      </BarChart.ActiveValueLine>
    </BarChart.Root>
  );
}

function FigureOracle(): ReactElement {
  return (
    <LineChart.Root
      data={CHART_ROWS}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      style={STYLE}
      aria-label="Day consumption per month">
      <LineChart.Headline>
        <LineChart.ActiveValue dataKey="night" fallback="max" />
        <span>Peak night use</span>
      </LineChart.Headline>
      <LineChart.Takeaway>Use falls {5} months running</LineChart.Takeaway>
      <LineChart.Background variant="grid" />
      <LineChart.Line dataKey="night" />
    </LineChart.Root>
  );
}

function EmptyOracle(): ReactElement {
  return (
    <LineChart.Root
      data={[]}
      config={CHART_CONFIG}
      xKey="month"
      data-intro="none"
      style={STYLE}
      aria-label="Day consumption per month">
      <LineChart.YAxis />
      <LineChart.XAxis />
      <LineChart.Empty />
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
