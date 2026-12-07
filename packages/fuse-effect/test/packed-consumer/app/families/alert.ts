import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Alert } from "@elmeragroup/fuse-effect/alert";

import type { PageFamily } from "../family";

const AlertMessage = UiSchema.TaggedEnum({ RetriedPacked: {} });

/** A warning `status` Alert, "Packed sync delayed", whose "Packed retry" presses count in an output. */
const Alerts = Html.component({
  name: "PackedAlert",
  model: Schema.Struct({ retries: Schema.Finite }),
  message: AlertMessage,
}).make({
  init: () => ({ retries: 0 }),
  update: { RetriedPacked: ($) => $.evolve({ retries: (count) => count + 1 }) },
  view: (h, model) =>
    h.div.children(
      Alert.Root(h, {
        variant: "warning",
        role: "status",
        action: { label: "Packed retry", onAction: AlertMessage.RetriedPacked() },
        children: Alert.Title(h.h3).children("Packed sync delayed"),
      }),
      h.output.attr("aria-label", "Packed retries").children(String(model.retries))
    ),
});

/** The Alert, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Alerts(h, {}) };
