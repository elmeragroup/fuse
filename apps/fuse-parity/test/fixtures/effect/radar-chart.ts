// Fuse's RadarChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { RadarChart } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const RadarChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["series", "readouts", "tooltip"]),
});

/** The RadarChart fixture's props. */
export type RadarChartFixtureOptions = typeof RadarChartFixtureProps.Type;

/** Six spokes of two series, the first estimated on its second spoke and missing on its fifth. */
export const RADAR_ROWS = [
  { area: "Kitchen", now: 3, last: 2 },
  { area: "Living", now: 1, last: 4, quality: "estimated" },
  { area: "Bath", now: 4, last: 2 },
  { area: "Office", now: 2, last: 5 },
  { area: "Garage", now: null, last: 2 },
  { area: "Garden", now: 1, last: 3 },
];

/** The config every state writes. */
export const RADAR_CONFIG = {
  now: { label: "This year", color: "chart-1", qualityKey: "quality" },
  last: { label: "Last year", color: "chart-2" },
} as const;

/** The chart's name every state writes. */
export const RADAR_LABEL = "Rooms";

/** The box the chart sits in, written as an inline style by both renderers. */
export const RADAR_BOX = "width:320px";

/** The radar at rest with the parts the state names. */
const RadarChartFixture = Html.component({
  name: "RadarChartFixture",
  props: RadarChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    return h.div.attr("style", RADAR_BOX).children(
      RadarChart(h, {
        label: RADAR_LABEL,
        props: {
          data: RADAR_ROWS,
          config: RADAR_CONFIG,
          nameKey: "area",
          intro: "none",
          locale: "en-US",
          defaultActiveName: state === "tooltip" ? "Bath" : undefined,
        },
        view: (radar) => {
          switch (state) {
            case "readouts":
              return radar.root(h.figure, radar.line({ dataKey: "now" }), radar.legend(), radar.table());
            case "tooltip":
              return radar.root(
                h.figure,
                radar.grid(),
                radar.line({ dataKey: "now" }),
                radar.activeDot({ dataKey: "now" }),
                radar.tooltip()
              );
            default:
              return radar.root(
                h.figure,
                radar.grid({ variant: "circle" }),
                radar.angleAxis(),
                radar.radiusAxis(),
                radar.area({ dataKey: "now" }),
                radar.line({ dataKey: "now" }),
                radar.line({ dataKey: "last", variant: "quiet" }),
                radar.dots({ dataKey: "now", variant: "ring" })
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse RadarChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the chart before the test ends.
 */
export const mountRadarChart = (options: RadarChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(RadarChartFixture, options, container, { key }), parent);
