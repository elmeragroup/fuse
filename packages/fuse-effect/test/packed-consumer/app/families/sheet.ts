import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Sheet } from "@elmeragroup/fuse-effect/sheet";

import type { PageFamily } from "../family";

const SheetMessage = UiSchema.TaggedEnum({ RequestedMeter: { open: Schema.Boolean } });

/** A Sheet on the left, under a clipping ancestor. */
const MeterSheet = Html.component({
  name: "PackedSheet",
  model: Schema.Struct({ meter: Schema.Boolean }),
  message: SheetMessage,
}).make({
  init: () => ({ meter: false }),
  update: {
    RequestedMeter: ($, { open }) => $.evolve({ meter: open }),
  },
  view: (h, model) =>
    // A transformed, clipping ancestor for the sheet, whose panel fills the viewport's left edge.
    h.div
      .attr("style", "transform: translate(8px, 8px); overflow: hidden; width: 200px; height: 30px")
      .children(
        Sheet(h, {
          key: "meter",
          props: { open: model.meter },
          side: "left",
          onEmit: {
            RequestedOpen: () => SheetMessage.RequestedMeter({ open: true }),
            RequestedClose: () => SheetMessage.RequestedMeter({ open: false }),
            Settled: () => undefined,
            Snapped: () => undefined,
          },
          view: (sheet) =>
            h.div.children(
              sheet.trigger(h.button).children("Meter details"),
              sheet.panel(
                {},
                sheet.header(h.div).children(sheet.title(h.h2).children("Meter readings")),
                sheet.body(h.div).children("Usage history.")
              )
            ),
        })
      ),
});

/** The part after the menus. */
export const family: PageFamily = { order: 70, view: (h) => MeterSheet(h, {}) };
