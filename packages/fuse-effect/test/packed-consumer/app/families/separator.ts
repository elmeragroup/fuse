import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Separator } from "@elmeragroup/fuse-effect/separator";

import type { PageFamily } from "../family";

/** A vertical separator between two words, in a row 24px tall. */
const MeterRow = Html.component({
  name: "PackedSeparator",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "display:flex;height:24px;gap:8px")
      .children(
        h.span.children("Meters"),
        Separator(h, { props: { orientation: "vertical" } }),
        h.span.children("Tariffs list")
      ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => MeterRow(h, {}) };
