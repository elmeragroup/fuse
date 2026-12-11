// Fuse's Sparkline and SparklineHover for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Sparkline, SparklineHover } from "@elmeragroup/fuse-effect/chart";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SparklineFixtureProps = Schema.Struct({
  state: Schema.Literals(["line", "area", "bar", "still", "gliding"]),
});

/** The Sparkline fixture's props. */
export type SparklineFixtureOptions = typeof SparklineFixtureProps.Type;

/** The values every state draws: a dip below zero, a gap and a peak. */
export const SPARKLINE_DATA = [3, 5, -2, null, 6, 4] as const;

/** The name's label every state writes. */
export const SPARKLINE_LABEL = "Spot price";

/** The box the Sparkline sits in, written as an inline style by both renderers. */
export const SPARKLINE_BOX = "width:240px";

/** A Sparkline in the state the props name, inside a SparklineHover when `gliding`. */
const SparklineFixture = Html.component({
  name: "SparklineFixture",
  props: SparklineFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => {
    const { state } = h.props;
    const sparkline = Sparkline(h, {
      label: SPARKLINE_LABEL,
      data: SPARKLINE_DATA,
      locale: "en-US",
      variant: state === "area" || state === "bar" ? state : "line",
      emphasis: "max",
      reference: state === "line" ? 4 : undefined,
      hover: state === "still" ? "none" : undefined,
      intro: state === "still" ? "none" : undefined,
    });
    return state === "gliding"
      ? SparklineHover(h, { element: h.div.attr("style", SPARKLINE_BOX).children(sparkline) })
      : h.div.attr("style", SPARKLINE_BOX).children(sparkline);
  },
});

/**
 * Mounts a Fuse Sparkline.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the Sparkline before the test ends.
 */
export const mountSparkline = (options: SparklineFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SparklineFixture, options, container, { key }), parent);
