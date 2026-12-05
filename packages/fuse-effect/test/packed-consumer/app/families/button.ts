import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Button } from "@elmeragroup/fuse-effect/button";

import type { PageFamily } from "../family";

const SaveMessage = UiSchema.TaggedEnum({ Saved: {}, Finished: {} });

/** A Save Button that turns pending on its own press, and a Finish button that ends the action. */
const PendingSave = Html.component({
  name: "PackedPendingButton",
  model: Schema.Struct({ saving: Schema.Boolean, saves: Schema.Finite }),
  message: SaveMessage,
}).make({
  init: () => ({ saving: false, saves: 0 }),
  update: {
    Saved: ($) => $.evolve({ saving: () => true, saves: (count) => count + 1 }),
    Finished: ($) => $.evolve({ saving: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      Button(h, { pending: model.saving, onPress: SaveMessage.Saved() }).children(
        h.span.children(model.saving ? "Lagrer" : "Lagre")
      ),
      h.button.attr("type", "button").on("click", SaveMessage.Finished()).children("Ferdig"),
      h.output.attr("aria-label", "Saves").children(String(model.saves))
    ),
});

/** The pending Button, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => PendingSave(h, {}) };
