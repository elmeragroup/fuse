// Fuse's RadialChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { RadialChart, RadialChartSkeleton } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const RadialChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["rings", "dotted", "readouts", "tooltip", "decor", "skeleton"]),
});

/** The RadialChart fixture's props. */
export type RadialChartFixtureOptions = typeof RadialChartFixtureProps.Type;

/** Three budgets, the third past its maximum. */
export const RADIAL_ROWS = [
  { budget: "heating", kwh: 412, limit: 500 },
  { budget: "water", kwh: 168, limit: 200 },
  { budget: "car", kwh: 233, limit: 180 },
];

/** The config every state writes. */
export const RADIAL_CONFIG = {
  heating: { label: "Heating", color: "chart-1" },
  water: { label: "Hot water", color: "chart-2" },
  car: { label: "Car", color: "chart-3" },
} as const;

/** The chart's name every state writes. */
export const RADIAL_LABEL = "Budgets";

/** The box the chart sits in, written as an inline style by both renderers. */
export const RADIAL_BOX = "width:320px";

/** Three rings at rest with the parts the state names. */
const RadialChartFixture = Html.component({
  name: "RadialChartFixture",
  props: RadialChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    if (state === "skeleton")
      return h.div.attr("style", RADIAL_BOX).children(RadialChartSkeleton(h, { locale: "en-US" }));
    return h.div.attr("style", RADIAL_BOX).children(
      RadialChart(h, {
        label: RADIAL_LABEL,
        props: {
          data: RADIAL_ROWS,
          config: RADIAL_CONFIG,
          nameKey: "budget",
          valueKey: "kwh",
          maxKey: "limit",
          intro: "none",
          locale: "en-US",
          defaultActiveKey: state === "tooltip" ? "water" : undefined,
        },
        view: (radial) => {
          switch (state) {
            case "dotted":
              return radial.root(h.figure, radial.bar({ variant: "dotted" }));
            case "tooltip":
              return radial.root(h.figure, radial.bar(), radial.tooltip());
            case "decor":
              return radial.root(
                h.figure,
                radial.background({ variant: "grid" }),
                radial.glow({ dataKey: "heating" }),
                radial.bar()
              );
            case "readouts":
              return radial.root(
                h.figure,
                radial.bar(),
                radial.center(h.div, radial.centerValue(), radial.centerMax()),
                radial.legend(),
                radial.table()
              );
            default:
              return radial.root(h.figure, radial.track(), radial.bar());
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse RadialChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the chart before the test ends.
 */
export const mountRadialChart = (options: RadialChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(RadialChartFixture, options, container, { key }), parent);
