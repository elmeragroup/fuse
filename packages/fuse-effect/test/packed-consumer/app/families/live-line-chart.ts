import { LiveLineChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** 14:00:00 in Oslo on 16 October 2026. */
const NOON = Date.UTC(2026, 9, 16, 12);

/**
 * A LiveLineChart of three readings in Bokmål, 15rem wide with a 124px plot, paused, so its window
 * ends at the latest reading whatever the clock reads and the live dot runs no ping.
 */
export const family: PageFamily = {
  order: 1070,
  view: (h) =>
    LiveLineChart(h, {
      label: "Spotpris nå",
      props: {
        data: [
          { time: NOON, value: 0 },
          { time: NOON + 10_000, value: 50 },
          { time: NOON + 20_000, value: 100 },
        ],
        label: "Pris",
        timeZone: "Europe/Oslo",
        paused: true,
        locale: "nb-NO",
      },
      view: (live) =>
        live.root(
          h.figure.attr("style", "width: 15rem; margin-top: 2rem; --chart-plot-height: 124px"),
          live.line({ curve: "linear" })
        ),
    }),
};
