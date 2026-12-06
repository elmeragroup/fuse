import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Span } from "@elmeragroup/fuse-effect/span";

import type { PageFamily } from "../family";

/**
 * A truncated Span in a 96px box. A truncated span ellipsizes only as a block, and the box and the
 * block are inline styles, since the standalone sheet holds only the classes the package draws.
 */
const PackedSpan = Html.component({
  name: "PackedSpan",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", "width: 96px")
      .children(
        Span(h, { truncate: true })
          .attr("style", "display: block")
          .children("Et pakket notat for langt for boksen")
      ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedSpan(h, {}) };
