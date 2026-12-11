// The chart families' gallery entries, which the registry lists among the rest in its own order.
import { mountChart } from "../fixtures/effect/chart";
import { mountGaugeChart } from "../fixtures/effect/gauge-chart";
import { mountSparkline } from "../fixtures/effect/sparkline";
import { renderChartOracle } from "../fixtures/react/chart";
import { renderGaugeChartOracle } from "../fixtures/react/gauge-chart";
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
