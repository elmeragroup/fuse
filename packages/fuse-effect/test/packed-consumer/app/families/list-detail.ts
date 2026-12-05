import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ListDetail } from "@elmeragroup/fuse-effect/list-detail";

import type { PageFamily } from "../family";

const ListDetailMessage = UiSchema.TaggedEnum({ Requested: { open: Schema.Boolean } });

/** A ListDetail in a 960px frame, wide enough for its pane beside the list. */
const PackedListDetail = Html.component({
  name: "PackedListDetail",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ListDetailMessage,
}).make({
  init: () => ({ open: false }),
  update: { Requested: ($, { open }) => $.evolve({ open: () => open }) },
  view: (h, model) =>
    h.div
      .attrs({ "data-testid": "packed-list-detail", style: "width: 960px; height: 200px; display: flex" })
      .children(
        ListDetail(h, {
          props: { open: model.open },
          onEmit: {
            RequestedOpen: () => ListDetailMessage.Requested({ open: true }),
            RequestedClose: () => ListDetailMessage.Requested({ open: false }),
          },
          view: (parts) =>
            parts.root(h.div.class("flex-1")).children(
              parts.list(h.div).children(h.button.attr("type", "button").children("Packed order")),
              parts.detail({}, (detail) => [detail.title(h.h2).children("Packed order detail")])
            ),
        })
      ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedListDetail(h, {}) };
