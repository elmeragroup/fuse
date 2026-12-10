import { Sparkline, SparklineHover } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** A line Sparkline of [2, 6, 4] inside a SparklineHover, 15rem wide, after the page's other parts. */
export const family: PageFamily = {
  order: 1000,
  view: (h) =>
    SparklineHover(h, {
      element: h.div
        .attr("style", "width: 15rem; margin-top: 2rem")
        .children(Sparkline(h, { label: "Spotpris", data: [2, 6, 4], locale: "nb-NO", curve: "linear" })),
    }),
};
