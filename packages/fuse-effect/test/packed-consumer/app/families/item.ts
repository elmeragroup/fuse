import { Item } from "@elmeragroup/fuse-effect/item";

import type { PageFamily } from "../family";

/** An `Item.Group` named "Packed items" of a plain row, a separator and a link row. */
export const family: PageFamily = {
  order: 1000,
  view: (h) =>
    Item.Group(h, {
      element: h.div.attr("aria-label", "Packed items"),
      children: [
        Item.Root(h, { key: "plain", children: Item.Title(h.div).children("Packed plain row") }),
        Item.Separator(h, { key: "rule" }),
        Item.Root(h, {
          key: "link",
          element: h.a.attr("href", "#packed-item"),
          children: Item.Title(h.div).children("Packed link row"),
        }),
      ],
    }),
};
