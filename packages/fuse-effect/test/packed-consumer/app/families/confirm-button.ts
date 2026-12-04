import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ConfirmButton } from "@elmeragroup/fuse-effect/confirm-button";

import type { PageFamily } from "../family";

const ConfirmMessage = UiSchema.TaggedEnum({ Armed: {}, Confirmed: {}, Disarmed: {} });

/** A destructive ConfirmButton, "Slett" at rest and "Bekreft sletting" while armed, and its confirms. */
const Remove = Html.component({
  name: "PackedConfirmButton",
  model: Schema.Struct({ armed: Schema.Boolean, confirms: Schema.Finite }),
  message: ConfirmMessage,
}).make({
  init: () => ({ armed: false, confirms: 0 }),
  update: {
    Armed: ($) => $.evolve({ armed: () => true }),
    Confirmed: ($) => $.evolve({ armed: () => false, confirms: (count) => count + 1 }),
    Disarmed: ($) => $.evolve({ armed: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      ConfirmButton(h, {
        armed: model.armed,
        onArm: ConfirmMessage.Armed(),
        onConfirm: ConfirmMessage.Confirmed(),
        onDisarm: ConfirmMessage.Disarmed(),
        variant: "destructive",
        children: "Slett",
        armedChildren: "Bekreft sletting",
      }),
      h.output.attr("aria-label", "Confirms").children(String(model.confirms))
    ),
});

/** The ConfirmButton, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Remove(h, {}) };
