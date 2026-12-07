import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Code } from "@elmeragroup/fuse-effect/code";

import type { PageFamily } from "../family";

/** A named Code block. */
const PackedCode = Html.component({
  name: "PackedCode",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Code(h, { code: "const pakket = 1;" }).attr("aria-label", "Pakket kode"),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedCode(h, {}) };
