import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Kbd, KbdGroup } from "@elmeragroup/fuse-effect/kbd";

import type { PageFamily } from "../family";

/** A key combination. */
const PackedKbd = Html.component({
  name: "PackedKbd",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    KbdGroup(h).attr("aria-label", "Pakket snarvei").children(Kbd(h).children("⌘"), Kbd(h).children("K")),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedKbd(h, {}) };
