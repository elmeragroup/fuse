// Item rows: a compact group of outline rows with a plain row, a separator and a link row, then a
// loose row with a header and a visible footer, and a loose separator. Parity and looks mount this
// fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Item } from "@elmeragroup/fuse-effect/item";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ItemFixtureProps = Schema.Struct({ group: Schema.Literals(["default", "compact"]) });

/** The item fixture's props: the group's variant. */
export type ItemFixtureOptions = typeof ItemFixtureProps.Type;

/**
 * An `Item.Group` named "Addresses" of "Storgata 1", with icon media, a description and actions,
 * a separator and the "Kirkeveien 22" link row; then a muted "Order" row with a header and a
 * visible footer; then a loose separator.
 */
const ItemFixture = Html.component({
  name: "ItemFixture",
  props: ItemFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("style", "width: 360px").children(
      Item.Group(h, {
        key: "addresses",
        variant: h.props.group,
        element: h.div.attr("aria-label", "Addresses"),
        children: [
          Item.Root(h, {
            key: "storgata",
            variant: "outline",
            size: "sm",
            children: [
              Item.Media(h.div, { variant: "icon" }).children("●"),
              Item.Content(h.div).children(
                Item.Title(h.div).children("Storgata 1"),
                Item.Description(h.p).children("Main address")
              ),
              Item.Actions(h.div).children("Active"),
            ],
          }),
          Item.Separator(h, { key: "rule" }),
          Item.Root(h, {
            key: "kirkeveien",
            variant: "outline",
            size: "sm",
            element: h.a.attr("href", "#kirkeveien"),
            children: Item.Content(h.div).children(Item.Title(h.div).children("Kirkeveien 22")),
          }),
        ],
      }),
      Item.Root(h, {
        key: "order",
        variant: "muted",
        children: [
          Item.Header(h.div).children("Order 1042"),
          Item.Content(h.div).children(Item.Title(h.div).children("Order")),
          Item.Footer(h, { mode: "visible", children: "Delivered" }),
        ],
      }),
      Item.Separator(h, { key: "loose" })
    ),
});

/**
 * Mounts the Item rows.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountItems = (options: ItemFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ItemFixture, options, container, { key }), parent);
