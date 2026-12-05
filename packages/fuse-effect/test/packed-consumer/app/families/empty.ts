import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Empty } from "@elmeragroup/fuse-effect/empty";

import type { PageFamily } from "../family";

/** An outlined Empty with an icon and a title. */
const PackedEmpty = Html.component({
  name: "PackedEmpty",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Empty.Root(h, { variant: "outline" }).children(
      Empty.Header(h).children(
        Empty.Media(h, { variant: "icon" }).children("0"),
        Empty.Title(h).children("Ingen ordrer")
      )
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedEmpty(h, {}) };
