import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Card } from "@elmeragroup/fuse-effect/card";

import type { PageFamily } from "../family";

/** A Card titled "Packed card" with a section and a "Packed change plan" section button. */
const Cards = Html.component({
  name: "PackedCard",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Card.Root(h).children(
      Card.Header(h).children(Card.Title(h).children("Packed card")),
      Card.Section(h).children("Packed section"),
      Card.SectionButton(h).children("Packed change plan")
    ),
});

/** The Card, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Cards(h, {}) };
