import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Chart } from "@elmeragroup/fuse-effect/chart";
import type { ChartConfig } from "@elmeragroup/fuse-effect/chart";
// Fuse's cartesian Chart for Effect UI, for parity: a bar chart with its legend, tooltip and table,
// and a line chart whose default point shows its crosshair, active dot and tooltip.
import "@elmeragroup/fuse-effect/chart.css";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ChartFixtureProps = Schema.Struct({ demo: Schema.Literals(["bar", "line"]) });

/** The chart fixture's props. */
export type ChartFixtureOptions = typeof ChartFixtureProps.Type;

/** Six months of one household's day and night consumption, in kWh. */
export const CHART_ROWS = [
  { month: "Jan", day: 1531, night: 881 },
  { month: "Feb", day: 1384, night: 784 },
  { month: "Mar", day: 1220, night: 673 },
  { month: "Apr", day: 948, night: 499 },
  { month: "May", day: 712, night: 350 },
  { month: "Jun", day: 547, night: 259 },
] as const;

const ENERGY = { preset: "energy", unit: "kWh", maximumFractionDigits: 0 } as const;

/** The two series both renderers draw. */
export const CHART_CONFIG = {
  day: { label: "Day", color: "chart-1", format: ENERGY },
  night: { label: "Night", color: "chart-2", format: ENERGY },
} as const satisfies ChartConfig;

/** The month whose point the line chart shows from its first render. */
export const CHART_DEFAULT_X = "Mar";

/** The chart's box, set inline so both sides lay out the same plot. */
export const CHART_STYLE = "width: 32rem; height: 16rem";

/** The room above the chart, so a tooltip over the plot rests above it on both sides. */
export const CHART_ROOM = "padding-top: 8rem";

const ChartFixture = Html.component({
  name: "ChartFixture",
  props: ChartFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", CHART_ROOM).children(
      h.props.demo === "bar"
        ? Chart(h, {
            label: "Day and night consumption per month",
            props: {
              data: CHART_ROWS,
              config: CHART_CONFIG,
              xKey: "month",
              selectedKey: null,
              intro: "none",
            },
            view: (chart) =>
              chart.root(
                h.figure.attr("style", CHART_STYLE),
                chart.yAxis(),
                chart.xAxis(),
                chart.barGroup({ series: ["day", "night"] }, (group) => [
                  group.bar({ dataKey: "day" }),
                  group.bar({ dataKey: "night" }),
                ]),
                chart.legend(),
                chart.tooltip(),
                chart.table()
              ),
          })
        : Chart(h, {
            label: "Day consumption per month",
            props: {
              data: CHART_ROWS,
              config: CHART_CONFIG,
              xKey: "month",
              selectedKey: null,
              intro: "none",
              defaultActiveX: CHART_DEFAULT_X,
            },
            view: (chart) =>
              chart.root(
                h.figure.attr("style", CHART_STYLE),
                chart.yAxis(),
                chart.xAxis(),
                chart.line({ dataKey: "day" }),
                chart.crosshair({ variant: "line" }),
                chart.activeDot({ dataKey: "day" }),
                chart.tooltip()
              ),
          })
    ),
});

/**
 * Mounts a Fuse chart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts it before the test ends.
 */
export const mountChart = (options: ChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ChartFixture, options, container, { key }), parent);
