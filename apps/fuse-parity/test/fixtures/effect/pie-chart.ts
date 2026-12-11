// Fuse's PieChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { PieChart, PieChartSkeleton } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const PieChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["donut", "legend", "fold", "table", "tooltip", "decor", "skeleton"]),
});

/** The PieChart fixture's props. */
export type PieChartFixtureOptions = typeof PieChartFixtureProps.Type;

/** October's bill, and seven rows past the cap of 6, whose two smallest fold into Other. */
export const pieRows = (state: PieChartFixtureOptions["state"]) =>
  state === "fold"
    ? ["a", "b", "c", "d", "e", "f", "g"].map((part, index) => ({
        part,
        kr: [30, 25, 20, 15, 6, 4, 10][index] ?? 0,
      }))
    : [
        { part: "a", kr: 612 },
        { part: "b", kr: 438 },
        { part: "c", kr: 287 },
        { part: "d", kr: 49 },
      ];

/** The config every state writes. */
export const PIE_CONFIG = {
  a: { label: "Power", color: "chart-1" },
  b: { label: "Grid", color: "chart-2" },
  c: { label: "Taxes", color: "chart-3" },
  d: { label: "Fixed", color: "chart-4" },
  e: { label: "Fees", color: "chart-5" },
  f: { label: "Interest", color: "chart-6" },
  g: { label: "Other costs", color: "chart-7" },
} as const;

/** The pie's name every state writes. */
export const PIE_LABEL = "October's bill";

/** The format every state writes. */
export const PIE_FORMAT = { style: "currency", currency: "NOK", maximumFractionDigits: 0 } as const;

/** The box the pie sits in, written as an inline style by both renderers. */
export const PIE_BOX = "width:320px";

/** A pie at rest with the parts the state names. */
const PieChartFixture = Html.component({
  name: "PieChartFixture",
  props: PieChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    if (state === "skeleton")
      return h.div
        .attr("style", PIE_BOX)
        .children(PieChartSkeleton(h, { innerRadius: 0.62, locale: "en-US" }));
    return h.div.attr("style", PIE_BOX).children(
      PieChart(h, {
        label: PIE_LABEL,
        props: {
          data: pieRows(state),
          config: PIE_CONFIG,
          nameKey: "part",
          valueKey: "kr",
          valueFormat: PIE_FORMAT,
          innerRadius: 0.62,
          intro: "none",
          locale: "en-US",
          defaultActiveKey: state === "tooltip" ? "b" : undefined,
        },
        view: (pie) => {
          switch (state) {
            case "legend":
              return pie.root(h.figure, pie.pie(), pie.legend(), pie.legendToggleGroup());
            case "fold":
              return pie.root(h.figure, pie.pie({ cornerRadius: 4 }), pie.legend());
            case "table":
              return pie.root(h.figure, pie.pie(), pie.table());
            case "tooltip":
              return pie.root(h.figure, pie.pie(), pie.tooltip());
            case "decor":
              return pie.root(
                h.figure,
                pie.background(),
                pie.glow({ dataKey: "a" }),
                pie.pie(),
                pie.labels({ position: "outside" })
              );
            default:
              return pie.root(
                h.figure,
                pie.pie(),
                pie.center(h.div, pie.centerValue(), pie.centerShare(), pie.centerName({ text: "Total" }))
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse PieChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the pie before the test ends.
 */
export const mountPieChart = (options: PieChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(PieChartFixture, options, container, { key }), parent);
