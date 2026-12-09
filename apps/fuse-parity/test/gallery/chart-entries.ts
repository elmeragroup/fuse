// The chart families' gallery entries, which the registry lists among the rest in its own order.
import { mountChart } from "../fixtures/effect/chart";
import { renderChartOracle } from "../fixtures/react/chart";
import { each, entry } from "./gallery-entry";

export const CHART_ENTRY = entry(
  "chart",
  "Chart",
  ...each(renderChartOracle, mountChart, [
    ["bar", { demo: "bar" }],
    ["line", { demo: "line" }],
  ])
);
