// Fuse's ScatterChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { ScatterChart, ScatterChartSkeleton } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ScatterChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["marks", "guides", "readouts", "decor", "empty", "skeleton"]),
});

/** The ScatterChart fixture's props. */
export type ScatterChartFixtureOptions = typeof ScatterChartFixtureProps.Type;

/** Two series of weekly use against temperature, and a fitted normal line. */
export const SCATTER_ROWS = [
  { t: -2, kwh: 20_000, s: "now" },
  { t: 2, kwh: 90_000, s: "now" },
  { t: 8, kwh: 60_000, s: "now" },
  { t: 1, kwh: 140_000, s: "last" },
  { t: 12, kwh: 100_000, s: "last" },
  { t: -2, kwh: 30_000, s: "normal" },
  { t: 18, kwh: 160_000, s: "normal" },
];

/** The config every state writes. */
export const SCATTER_CONFIG = {
  now: { label: "This year", color: "chart-1" },
  last: { label: "Last year", color: "chart-4" },
  normal: { label: "Normal", color: "chart-2" },
} as const;

/** The chart's name every state writes. */
export const SCATTER_LABEL = "Use against temperature";

/** The box the chart sits in, written as an inline style by both renderers. */
export const SCATTER_BOX = "width:320px";

/** The figure's plot height, written as an inline style by both renderers. */
export const SCATTER_PLOT = "--chart-plot-height:160px";

/** The chart at rest with the parts the state names. */
const ScatterChartFixture = Html.component({
  name: "ScatterChartFixture",
  props: ScatterChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    if (state === "skeleton")
      return h.div.attr("style", SCATTER_BOX).children(ScatterChartSkeleton(h, { locale: "en-US" }));
    return h.div.attr("style", SCATTER_BOX).children(
      ScatterChart(h, {
        label: SCATTER_LABEL,
        props: {
          data: state === "empty" ? [] : SCATTER_ROWS,
          config: SCATTER_CONFIG,
          xKey: "t",
          yKey: "kwh",
          seriesKey: "s",
          xLabel: "Temperature",
          yLabel: "Use",
          intro: "none",
          locale: "en-US",
        },
        view: (scatter) => {
          const figure = h.figure.attr("style", SCATTER_PLOT);
          switch (state) {
            case "guides":
              return scatter.root(
                figure,
                scatter.grid(),
                scatter.xAxis({ label: "°C" }),
                scatter.yAxis(),
                scatter.referenceLine({ y: 90_000, label: "Target {value}" }),
                scatter.referenceLine({ x: 0, variant: "dashed" }),
                scatter.points({ dataKey: "now" })
              );
            case "readouts":
              return scatter.root(
                figure,
                scatter.points({ dataKey: "now" }),
                scatter.legend(),
                scatter.table()
              );
            case "decor":
              return scatter.root(
                figure,
                scatter.background({ variant: "grid" }),
                scatter.points({ dataKey: "now" }),
                scatter.headline(),
                scatter.takeaway({ text: "Colder weeks use more." })
              );
            case "empty":
              return scatter.root(figure, scatter.points({ dataKey: "now" }), scatter.empty());
            default:
              return scatter.root(
                figure,
                scatter.points({ dataKey: "now", size: "lg" }),
                scatter.points({ dataKey: "last", size: "sm", variant: "quiet" }),
                scatter.line({ dataKey: "normal", curve: "monotone", variant: "dashed" }),
                scatter.activeDot()
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse ScatterChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the chart before the test ends.
 */
export const mountScatterChart = (options: ScatterChartFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(ScatterChartFixture, options, container, { key }),
    parent
  );
