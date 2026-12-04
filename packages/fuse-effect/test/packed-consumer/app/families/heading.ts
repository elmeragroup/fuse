import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Heading } from "@elmeragroup/fuse-effect/heading";

import type { PageFamily } from "../family";

/** A level 3 Heading in uppercase. */
const PackedHeading = Html.component({
  name: "PackedHeading",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Heading(h, { level: 3, uppercase: true }).children("Pakket overskrift"),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedHeading(h, {}) };
