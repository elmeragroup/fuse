// Fuse's LiveLineChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { LiveLineChart } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const LiveLineChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["marks", "readouts", "decor", "empty"]),
});

/** The LiveLineChart fixture's props. */
export type LiveLineChartFixtureOptions = typeof LiveLineChartFixtureProps.Type;

/** 14:00:00 in Oslo on 16 October 2026. */
const NOON = Date.UTC(2026, 9, 16, 12);

/**
 * Five readings ten seconds apart. Both renderers hold them paused from the first render, so the
 * window ends at the latest one whatever the clock reads.
 */
export const LIVE_READINGS = [0, 40, 25, 70, 55].map((value, index) => ({
  time: NOON + index * 10_000,
  value,
}));

/** The chart's name every state writes. */
export const LIVE_LABEL = "Spot price now";

/** The value's name every state writes. */
export const LIVE_VALUE_LABEL = "Price";

/** The window every state writes: a minute. */
export const LIVE_WINDOW_MS = 60_000;

/** The zone every state prints its times in. */
export const LIVE_ZONE = "Europe/Oslo";

/** The box the chart sits in, written as an inline style by both renderers. */
export const LIVE_BOX = "width:320px";

/** The figure's plot height, written as an inline style by both renderers. */
export const LIVE_PLOT = "--chart-plot-height:160px";

/** The chart paused, with the parts the state names. */
const LiveLineChartFixture = Html.component({
  name: "LiveLineChartFixture",
  props: LiveLineChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    return h.div.attr("style", LIVE_BOX).children(
      LiveLineChart(h, {
        label: LIVE_LABEL,
        props: {
          data: state === "empty" ? [] : LIVE_READINGS,
          label: LIVE_VALUE_LABEL,
          windowMs: LIVE_WINDOW_MS,
          timeZone: LIVE_ZONE,
          paused: true,
          locale: "en-US",
        },
        view: (live) => {
          const figure = h.figure.attr("style", LIVE_PLOT);
          switch (state) {
            case "readouts":
              return live.root(figure, live.line(), live.crosshair(), live.tooltip(), live.table());
            case "decor":
              return live.root(
                figure,
                live.background({ variant: "grid" }),
                live.line(),
                live.headline(),
                live.takeaway({ text: "Prices rise toward evening." })
              );
            case "empty":
              return live.root(figure, live.line(), live.liveDot({ variant: "default" }), live.badge());
            default:
              return live.root(
                figure,
                live.grid(),
                live.yAxis(),
                live.xAxis(),
                live.area({ curve: "linear" }),
                live.line({ curve: "linear" }),
                live.liveDot({ variant: "default" }),
                live.badge()
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse LiveLineChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the chart before the test ends.
 */
export const mountLiveLineChart = (options: LiveLineChartFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(LiveLineChartFixture, options, container, { key }),
    parent
  );
