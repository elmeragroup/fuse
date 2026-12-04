import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Timeline } from "@elmeragroup/fuse-effect/timeline";

import type { PageFamily } from "../family";

/** A list named "Packed order" of one complete event, led by a row of one badge. */
const TimelinePart = Html.component({
  name: "PackedTimelinePart",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Timeline(h, {
      locale: "en-US",
      view: (list) =>
        list
          .root(h.ol.attr("aria-label", "Packed order"))
          .children(
            list
              .item(h.li, { status: "complete" })
              .children(
                list.indicator(h.div),
                list
                  .content(h.div)
                  .children(
                    list.badges(h.div).children(list.badge(h.span, { size: "sm" }).children("Spot")),
                    list.title(h.h3).children("Packed")
                  )
              )
          ),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => TimelinePart(h, {}) };
