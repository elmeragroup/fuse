import { GaugeChart } from "@elmeragroup/fuse-effect/chart";
import "@elmeragroup/fuse-effect/chart.css";

import type { PageFamily } from "../family";

/** A GaugeChart at 3.9 of 0 to 5 kWh in Bokmål, 15rem wide, with its track, fill, needle and center. */
export const family: PageFamily = {
  order: 1010,
  view: (h) =>
    GaugeChart(h, {
      label: "Forbruk denne timen",
      props: {
        value: 3.9,
        max: 5,
        locale: "nb-NO",
        valueFormat: { preset: "energy", unit: "kWh", maximumFractionDigits: 1 },
      },
      view: (gauge) =>
        gauge.root(
          h.figure.attr("style", "width: 15rem; margin-top: 2rem"),
          gauge.track(),
          gauge.fill(),
          gauge.needle(),
          gauge.center(h.div, gauge.centerValue())
        ),
    }),
};
