import { ScrollArea } from "@elmeragroup/fuse-effect/scroll-area";

import type { PageFamily } from "../family";

/** A 96px tall area with an always-visible scrollbar over a list that overflows it. */
export const family: PageFamily = {
  order: 1000,
  view: (h) =>
    ScrollArea(h, {
      type: "always",
      view: (area) =>
        area.area(
          h.div.attr("style", "width:240px;height:96px"),
          h.ul.children(
            ...Array.from({ length: 12 }, (_, index) => h.li.children(`Packed row ${String(index + 1)}`))
          )
        ),
    }),
};
