import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { TimelineList } from "@elmeragroup/fuse-effect/timeline-list";

import type { PageFamily } from "../family";

/** A list named "Packed order" of one complete event. */
const TimelineListPart = Html.component({
  name: "PackedTimelineListPart",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    TimelineList(h, {
      locale: "en-US",
      view: (list) =>
        list
          .root(h.ol.attr("aria-label", "Packed order"))
          .children(
            list
              .item(h.li, { status: "complete" })
              .children(
                list.indicator(h.div),
                list.content(h.div).children(list.title(h.h3).children("Packed"))
              )
          ),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => TimelineListPart(h, {}) };
