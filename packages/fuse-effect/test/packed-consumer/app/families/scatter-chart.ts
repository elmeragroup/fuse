import { ScatterChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/**
 * A ScatterChart of three readings in Bokmål, 15rem wide with a 140px plot, drawing one series'
 * points with no entrance.
 */
export const family: PageFamily = {
  order: 1060,
  view: (h) =>
    ScatterChart(h, {
      label: "Forbruk mot temperatur",
      props: {
        data: [
          { t: -2, kwh: 20_000, s: "now" },
          { t: 8, kwh: 90_000, s: "now" },
          { t: 18, kwh: 160_000, s: "now" },
        ],
        config: { now: { label: "Forbruk 2026", color: "chart-1" } },
        xKey: "t",
        yKey: "kwh",
        seriesKey: "s",
        locale: "nb-NO",
        // Below the fold the entrance waits in a paused animation, and the navigation check waits for
        // every animation on the page to finish.
        intro: "none",
      },
      view: (scatter) =>
        scatter.root(
          h.figure.attr("style", "width: 15rem; margin-top: 2rem; --chart-plot-height: 140px"),
          scatter.points({ dataKey: "now" })
        ),
    }),
};
