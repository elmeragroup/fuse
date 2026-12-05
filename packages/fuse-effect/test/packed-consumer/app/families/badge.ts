import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Badge } from "@elmeragroup/fuse-effect/badge";

import type { PageFamily } from "../family";

/** A destructive Badge, "Packed overdue". */
const Badges = Html.component({
  name: "PackedBadge",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.div.children(Badge(h, { variant: "destructive" }).children("Packed overdue")),
});

/** The Badge, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Badges(h, {}) };
