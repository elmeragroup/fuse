import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Text } from "@elmeragroup/fuse-effect/text";

import type { PageFamily } from "../family";

/** A bold Text drawn on a span. */
const PackedText = Html.component({
  name: "PackedText",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Text(h, { element: h.span, weight: "bold" }).children("Pakket tekst"),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedText(h, {}) };
