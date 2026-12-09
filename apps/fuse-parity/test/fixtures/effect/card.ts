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
      Card.Root(h).children(
        Card.Header(h).children(
          Card.Tag(h).children("Usage"),
          Card.Title(h).children("March usage"),
          Card.Description(h).children("Estimated consumption."),
          Card.Action(h).children("Live")
        ),
        Card.Content(h).children(h.p.children("412 kWh this month.")),
        Card.Footer(h).children("Updated today")
      ),
      Card.Root(h, { size: "lg" }).children(
        Card.Section(h).children(
          Card.SectionMedia(h).children("€"),
          Card.Content(h).children("Billing address")
        ),
        Card.SectionButton(h).children("Change plan"),
        Card.SectionButton(h, { element: h.a.attr("href", "#terms") }).children("Read the terms")
      ),
      Card.Root(h, { direction: "horizontal" }).children(
        Card.Header(h, { direction: "horizontal" }).children(
          Card.Title(h, {
            direction: "horizontal",
            size: "lg",
            icon: h.span.attr("aria-hidden", "true").children("★"),
          }).children("Contract"),
          Card.Description(h, { direction: "horizontal", size: "xs" }).children("Fixed price.")
        ),
        Card.Content(h, { direction: "horizontal" }).children("Ends in March."),
        Card.Footer(h, { direction: "horizontal" }).children("Renew")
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
