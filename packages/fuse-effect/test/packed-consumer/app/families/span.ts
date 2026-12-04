import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Span } from "@elmeragroup/fuse-effect/span";

import type { PageFamily } from "../family";

/** A truncated Span in a narrow box. */
const PackedSpan = Html.component({
  name: "PackedSpan",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .class("w-24")
      .children(Span(h, { truncate: true }).children("Et pakket notat for langt for boksen")),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedSpan(h, {}) };
