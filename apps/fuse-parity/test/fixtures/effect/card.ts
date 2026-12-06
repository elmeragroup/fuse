// Three cards: a vertical card with every header part, a content and a footer; a large card of
// stacked sections; and a horizontal card. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Card } from "@elmeragroup/fuse-effect/card";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/**
 * The cards: "March usage" with a tag, a description, an action, a content and a footer; a large
 * card of a section with media, a section button and a link section; and a horizontal "Contract"
 * card whose title has an icon.
 */
const CardFixture = Html.component({
  name: "CardFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "display: grid; gap: 16px; width: 360px").children(
      Card.Root(h.div).children(
        Card.Header(h.div).children(
          Card.Tag(h.div).children("Usage"),
          Card.Title(h.h3).children("March usage"),
          Card.Description(h.p).children("Estimated consumption."),
          Card.Action(h.div).children("Live")
        ),
        Card.Content(h.div).children(h.p.children("412 kWh this month.")),
        Card.Footer(h.div).children("Updated today")
      ),
      Card.Root(h.div, { size: "lg" }).children(
        Card.Section(h.div).children(
          Card.SectionMedia(h.span).children("€"),
          Card.Content(h.div).children("Billing address")
        ),
        Card.SectionButton(h.button).children("Change plan"),
        Card.SectionButton(h.a.attr("href", "#terms")).children("Read the terms")
      ),
      Card.Root(h.div, { direction: "horizontal" }).children(
        Card.Header(h.div, { direction: "horizontal" }).children(
          Card.Title(h.h3, {
            direction: "horizontal",
            size: "lg",
            icon: h.span.attr("aria-hidden", "true").children("★"),
          }).children("Contract"),
          Card.Description(h.p, { direction: "horizontal", size: "xs" }).children("Fixed price.")
        ),
        Card.Content(h.div, { direction: "horizontal" }).children("Ends in March."),
        Card.Footer(h.div, { direction: "horizontal" }).children("Renew")
      )
    ),
});

/**
 * Mounts the cards.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCards = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CardFixture, {}, container, { key }), parent);
