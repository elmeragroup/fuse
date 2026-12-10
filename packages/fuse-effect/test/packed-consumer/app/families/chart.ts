import { BarChart } from "@elmeragroup/fuse-effect/chart";
import type { ChartConfig } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** Three months of one household's consumption, the middle one the highest. */
const MONTHS = [
  { month: "Jan", kwh: 420 },
  { month: "Feb", kwh: 610 },
  { month: "Mar", kwh: 380 },
];

const CONFIG = { kwh: { label: "Forbruk", color: "chart-1" } } as const satisfies ChartConfig;

/**
 * A bar chart with axes, a grid, a reference line at 500 kWh and the tooltip, on a box of its own
 * size, after the page's other parts.
 */
export const family: PageFamily = {
  order: 1000,
  view: (h) =>
    BarChart(h, {
      label: "Forbruk per måned",
      props: { data: MONTHS, config: CONFIG, xKey: "month", selectedKey: null, intro: "none" },
      view: (chart) =>
        chart.root(
          h.figure.attr("style", "width: 24rem; height: 12rem; margin-top: 6rem"),
          chart.grid(),
          chart.yAxis(),
          chart.xAxis(),
          chart.bar({ dataKey: "kwh" }),
          chart.referenceLine({ y: 500, label: "Snitt" }),
          chart.tooltip()
        ),
    }),
};
