import { RadarChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** A RadarChart of four rooms in Bokmål, 15rem wide, with its grid and one series. */
export const family: PageFamily = {
  order: 1040,
  view: (h) =>
    RadarChart(h, {
      label: "Rom",
      props: {
        data: [
          { room: "Kjøkken", kwh: 1 },
          { room: "Stue", kwh: 2 },
          { room: "Bad", kwh: 3 },
          { room: "Kontor", kwh: 4 },
        ],
        config: { kwh: { label: "Forbruk", color: "chart-1" } },
        nameKey: "room",
        max: 4,
        locale: "nb-NO",
      },
      view: (radar) =>
        radar.root(
          h.figure.attr("style", "width: 15rem; margin-top: 2rem"),
          radar.grid(),
          radar.line({ dataKey: "kwh" })
        ),
    }),
};
