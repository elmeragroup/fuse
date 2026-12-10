// Fuse's GaugeChart for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { GaugeChart } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const GaugeChartFixtureProps = Schema.Struct({
  state: Schema.Literals(["notches", "solid", "sector", "empty", "over"]),
});

/** The GaugeChart fixture's props. */
export type GaugeChartFixtureOptions = typeof GaugeChartFixtureProps.Type;

/** The reading each state shows, in kWh of 0 to 5, or none. */
export const gaugeValue = (state: GaugeChartFixtureOptions["state"]) =>
  state === "empty" ? null : state === "over" ? 5.6 : 3.9;

/** The gauge's name every state writes. */
export const GAUGE_LABEL = "Consumption this hour";

/** The format every state writes. */
export const GAUGE_FORMAT = { preset: "energy", unit: "kWh", maximumFractionDigits: 1 } as const;

/** The box the gauge sits in, written as an inline style by both renderers. */
export const GAUGE_BOX = "width:280px";

/** A gauge at rest with the parts the state names. */
const GaugeChartFixture = Html.component({
  name: "GaugeChartFixture",
  props: GaugeChartFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    return h.div.attr("style", GAUGE_BOX).children(
      GaugeChart(h, {
        label: GAUGE_LABEL,
        props: {
          value: gaugeValue(state),
          max: 5,
          valueFormat: GAUGE_FORMAT,
          intro: "none",
          locale: "en-US",
        },
        view: (gauge) => {
          switch (state) {
            case "solid":
              return gauge.root(
                h.figure,
                gauge.zone({ from: 4, to: 5, color: "chart-sentiment-negative" }),
                gauge.progressRing({ color: "chart-2" }),
                gauge.track({ variant: "solid" }),
                gauge.glow(),
                gauge.fill(),
                gauge.center(h.div, gauge.centerValue(), gauge.centerLabel(h.span).children("this hour"))
              );
            case "sector":
              return gauge.root(
                h.figure,
                gauge.ruler({ variant: "outside" }),
                gauge.sector({ variant: "radial" }),
                gauge.dots({ variant: "fade", rings: 3 }),
                gauge.needle({ variant: "triangle" })
              );
            case "empty":
              return gauge.root(h.figure, gauge.track(), gauge.empty());
            default:
              return gauge.root(
                h.figure,
                gauge.track(),
                gauge.fill(),
                gauge.ruler(),
                gauge.needle(),
                gauge.center(h.div, gauge.centerValue())
              );
          }
        },
      })
    );
  },
});

/**
 * Mounts a Fuse GaugeChart.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the gauge before the test ends.
 */
export const mountGaugeChart = (options: GaugeChartFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(GaugeChartFixture, options, container, { key }), parent);
