import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Link } from "@elmeragroup/fuse-effect/link";

import type { PageFamily } from "../family";

/** A Link in a sentence. */
const PackedLink = Html.component({
  name: "PackedLink",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.p.children(Link(h).attr("href", "#pakket").children("Pakket lenke")),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedLink(h, {}) };
