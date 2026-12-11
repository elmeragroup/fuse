import { RadialChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** A RadialChart of two budgets in Bokmål, 15rem wide, with its tracks and rings. */
export const family: PageFamily = {
  order: 1030,
  view: (h) =>
    RadialChart(h, {
      label: "Budsjett",
      props: {
        data: [
          { budget: "heating", kwh: 412, limit: 500 },
          { budget: "water", kwh: 168, limit: 200 },
        ],
        config: {
          heating: { label: "Varme", color: "chart-1" },
          water: { label: "Varmtvann", color: "chart-2" },
        },
        nameKey: "budget",
        valueKey: "kwh",
        maxKey: "limit",
        locale: "nb-NO",
      },
      view: (radial) =>
        radial.root(h.figure.attr("style", "width: 15rem; margin-top: 2rem"), radial.track(), radial.bar()),
    }),
};
