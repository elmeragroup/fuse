// Fuse's AspectRatio for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { AspectRatio } from "@elmeragroup/fuse-effect/aspect-ratio";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const AspectRatioFixtureProps = Schema.Struct({ ratio: Schema.Literals(["1:1", "16:9", "9:16"]) });

/** The aspect ratio fixture's props. */
export type AspectRatioFixtureOptions = typeof AspectRatioFixtureProps.Type;

/** A 160px wide Fuse frame with a muted fill, so its shape shows. */
const AspectRatioFixture = Html.component({
  name: "AspectRatioFixture",
  props: AspectRatioFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width:160px")
      .children(
        AspectRatio(h.div, { ratio: h.props.ratio }).children(h.div.class("size-full rounded-md bg-muted"))
      ),
});

/**
 * Mounts a Fuse aspect ratio frame.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the frame before the test ends.
 */
export const mountAspectRatio = (options: AspectRatioFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AspectRatioFixture, options, container, { key }), parent);
