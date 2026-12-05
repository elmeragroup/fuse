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
    Card.Root(h.div).children(
      Card.Header(h.div).children(Card.Title(h.h3).children("Packed card")),
      Card.Section(h.div).children("Packed section"),
      Card.SectionButton(h.button).children("Packed change plan")
    ),
});

/** The Card, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Cards(h, {}) };
