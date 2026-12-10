// Fuse's ClockChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { ClockChart } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ClockChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["series", "readouts", "tooltip"]),
});

/** The ClockChart fixture's props. */
export type ClockChartFixtureOptions = typeof ClockChartFixtureProps.Type;

const HOUR = 3_600_000;

/** Midnight in Oslo on 25 October 2025, a 24-hour day. */
const DAY = Date.parse("2025-10-24T22:00:00Z");

/** A day of hourly readings for the home and the cabin, which stack, the home's 03:00 estimated. */
export const CLOCK_ROWS = Array.from({ length: 24 }, (_, hour) => ({
  start: DAY + hour * HOUR,
  home: 1 + ((hour * 7) % 5) / 2,
  cabin: 0.5 + (hour % 3) / 4,
  quality: hour === 3 ? ("estimated" as const) : undefined,
}));

/** The config every state writes. */
export const CLOCK_CONFIG = {
  home: { label: "Home", color: "chart-1", stack: "site", qualityKey: "quality" },
  cabin: { label: "Cabin", color: "chart-2", stack: "site" },
} as const;

/** The chart's name every state writes. */
export const CLOCK_LABEL = "Day";

/** The instant Now points at: 14:30 in Oslo. */
export const CLOCK_NOW = DAY + 14.5 * HOUR;

/** The slot the tooltip state opens on: 09:00 in Oslo. */
export const CLOCK_ACTIVE = DAY + 9 * HOUR;

/** The zone every state writes. */
export const CLOCK_ZONE = "Europe/Oslo";

/** The box the chart sits in, written as an inline style by both renderers. */
export const CLOCK_BOX = "width:320px";

/** The dial at rest with the parts the state names. */
const ClockChartFixture = Html.component({
  name: "ClockChartFixture",
  props: ClockChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    return h.div.attr("style", CLOCK_BOX).children(
      ClockChart(h, {
        label: CLOCK_LABEL,
        props: {
          data: CLOCK_ROWS,
          config: CLOCK_CONFIG,
          xKey: "start",
          cycle: "day",
          interval: "hour",
          now: CLOCK_NOW,
          timeZone: CLOCK_ZONE,
          intro: "none",
          locale: "en-US",
          defaultActiveX: state === "tooltip" ? CLOCK_ACTIVE : undefined,
        },
        view: (clock) => {
          switch (state) {
            case "readouts":
              return clock.root(
                h.figure,
                clock.column({ dataKey: "home" }),
                clock.column({ dataKey: "cabin" }),
                clock.now(),
                clock.center(h.div),
                clock.legend(),
                clock.table()
              );
            case "tooltip":
              return clock.root(
                h.figure,
                clock.grid(),
                clock.column({ dataKey: "home" }),
                clock.column({ dataKey: "cabin" }),
                clock.scrubber(),
                clock.tooltip()
              );
            default:
              return clock.root(
                h.figure,
                clock.grid(),
                clock.angleAxis(),
                clock.radiusAxis(),
                clock.area({ dataKey: "cabin" }),
                clock.line({ dataKey: "home" }),
                clock.dots({ dataKey: "home", variant: "ring" }),
                clock.marker({ dataKey: "home", at: "max" }),
                clock.valueLabel({ dataKey: "home", at: "max" })
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse ClockChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the chart before the test ends.
 */
export const mountClockChart = (options: ClockChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ClockChartFixture, options, container, { key }), parent);
