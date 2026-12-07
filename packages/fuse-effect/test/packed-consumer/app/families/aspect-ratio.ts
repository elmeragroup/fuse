import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { AspectRatio } from "@elmeragroup/fuse-effect/aspect-ratio";

import type { PageFamily } from "../family";

/** A 240px wide 16:9 frame. */
const Frame = Html.component({
  name: "PackedAspectRatio",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width:240px")
      .children(AspectRatio(h.div.attrs({ role: "group", "aria-label": "Video frame" }), { ratio: "16:9" })),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => Frame(h, {}) };
