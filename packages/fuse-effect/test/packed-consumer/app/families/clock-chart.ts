import { ClockChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** Midnight in Oslo on 25 October 2025, a 24-hour day. */
const DAY = Date.parse("2025-10-24T22:00:00Z");

/** A ClockChart of a day's hourly readings in Bokmål in Oslo, 15rem wide, as Dots over its grid. */
export const family: PageFamily = {
  order: 1050,
  view: (h) =>
    ClockChart(h, {
      label: "Døgn",
      props: {
        data: [4, 0, 2, 1, ...Array.from({ length: 20 }, () => 1)].map((kwh, hour) => ({
          start: DAY + hour * 3_600_000,
          kwh,
        })),
        config: { kwh: { label: "kWh", color: "chart-1" } },
        xKey: "start",
        cycle: "day",
        interval: "hour",
        timeZone: "Europe/Oslo",
        locale: "nb-NO",
      },
      view: (clock) =>
        clock.root(
          h.figure.attr("style", "width: 15rem; margin-top: 2rem"),
          clock.grid(),
          clock.dots({ dataKey: "kwh" })
        ),
    }),
};
