import { PieChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** A PieChart of a 100 kr bill in Bokmål, 15rem wide, with its slices and its legend. */
export const family: PageFamily = {
  order: 1020,
  view: (h) =>
    PieChart(h, {
      label: "Regning",
      props: {
        data: [
          { part: "strom", kr: 50 },
          { part: "nettleie", kr: 30 },
          { part: "avgifter", kr: 15 },
          { part: "fast", kr: 5 },
        ],
        config: {
          strom: { label: "Strøm", color: "chart-1" },
          nettleie: { label: "Nettleie", color: "chart-2" },
          avgifter: { label: "Avgifter", color: "chart-3" },
          fast: { label: "Fastledd", color: "chart-4" },
        },
        nameKey: "part",
        valueKey: "kr",
        innerRadius: 0.5,
        locale: "nb-NO",
      },
      view: (pie) =>
        pie.root(h.figure.attr("style", "width: 15rem; margin-top: 2rem"), pie.pie(), pie.legend()),
    }),
};
