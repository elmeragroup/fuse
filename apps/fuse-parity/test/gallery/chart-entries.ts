// The chart families' gallery entries, which the registry lists among the rest in its own order.
import { mountChart } from "../fixtures/effect/chart";
import { mountClockChart } from "../fixtures/effect/clock-chart";
import { mountGaugeChart } from "../fixtures/effect/gauge-chart";
import { mountLiveLineChart } from "../fixtures/effect/live-line-chart";
import { mountPieChart } from "../fixtures/effect/pie-chart";
import { mountRadarChart } from "../fixtures/effect/radar-chart";
import { mountRadialChart } from "../fixtures/effect/radial-chart";
import { mountScatterChart } from "../fixtures/effect/scatter-chart";
import { mountSparkline } from "../fixtures/effect/sparkline";
import { renderChartOracle } from "../fixtures/react/chart";
import { renderClockChartOracle } from "../fixtures/react/clock-chart";
import { renderGaugeChartOracle } from "../fixtures/react/gauge-chart";
import { renderLiveLineChartOracle } from "../fixtures/react/live-line-chart";
import { renderPieChartOracle } from "../fixtures/react/pie-chart";
import { renderRadarChartOracle } from "../fixtures/react/radar-chart";
import { renderRadialChartOracle } from "../fixtures/react/radial-chart";
import { renderScatterChartOracle } from "../fixtures/react/scatter-chart";
import { renderSparklineOracle } from "../fixtures/react/sparkline";
import { each, entry } from "./gallery-entry";

export const CHART_ENTRY = entry(
  "chart",
  "Chart",
  ...each(renderChartOracle, mountChart, [
    ["bar", { demo: "bar" }],
    ["line", { demo: "line" }],
  ])
);

export const CLOCK_CHART_ENTRY = entry(
  "clock-chart",
  "ClockChart",
  ...each(renderClockChartOracle, mountClockChart, [
    ["series", { state: "series" }],
    ["readouts", { state: "readouts" }],
    ["tooltip", { state: "tooltip" }],
  ])
);

export const GAUGE_CHART_ENTRY = entry(
  "gauge-chart",
  "GaugeChart",
  ...each(renderGaugeChartOracle, mountGaugeChart, [
    ["notches", { state: "notches" }],
    ["solid", { state: "solid" }],
    ["sector", { state: "sector" }],
    ["empty", { state: "empty" }],
    ["over", { state: "over" }],
  ])
);

export const LIVE_LINE_CHART_ENTRY = entry(
  "live-line-chart",
  "LiveLineChart",
  ...each(renderLiveLineChartOracle, mountLiveLineChart, [
    ["marks", { state: "marks" }],
    ["readouts", { state: "readouts" }],
    ["decor", { state: "decor" }],
    ["empty", { state: "empty" }],
  ])
);

export const PIE_CHART_ENTRY = entry(
  "pie-chart",
  "PieChart",
  ...each(renderPieChartOracle, mountPieChart, [
    ["donut", { state: "donut" }],
    ["legend", { state: "legend" }],
    ["fold", { state: "fold" }],
    ["table", { state: "table" }],
    ["tooltip", { state: "tooltip" }],
    ["decor", { state: "decor" }],
    ["skeleton", { state: "skeleton" }],
  ])
);

export const RADAR_CHART_ENTRY = entry(
  "radar-chart",
  "RadarChart",
  ...each(renderRadarChartOracle, mountRadarChart, [
    ["series", { state: "series" }],
    ["readouts", { state: "readouts" }],
    ["tooltip", { state: "tooltip" }],
  ])
);

export const RADIAL_CHART_ENTRY = entry(
  "radial-chart",
  "RadialChart",
  ...each(renderRadialChartOracle, mountRadialChart, [
    ["rings", { state: "rings" }],
    ["dotted", { state: "dotted" }],
    ["readouts", { state: "readouts" }],
    ["tooltip", { state: "tooltip" }],
    ["decor", { state: "decor" }],
    ["skeleton", { state: "skeleton" }],
  ])
);

export const SCATTER_CHART_ENTRY = entry(
  "scatter-chart",
  "ScatterChart",
  ...each(renderScatterChartOracle, mountScatterChart, [
    ["marks", { state: "marks" }],
    ["guides", { state: "guides" }],
    ["readouts", { state: "readouts" }],
    ["decor", { state: "decor" }],
    ["empty", { state: "empty" }],
    ["skeleton", { state: "skeleton" }],
  ])
);

export const SPARKLINE_ENTRY = entry(
  "sparkline",
  "Sparkline",
  ...each(renderSparklineOracle, mountSparkline, [
    ["line", { state: "line" }],
    ["area", { state: "area" }],
    ["bar", { state: "bar" }],
    ["still", { state: "still" }],
    ["gliding", { state: "gliding" }],
  ])
);
