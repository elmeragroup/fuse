import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { AlertDialog } from "@elmeragroup/fuse-effect/alert-dialog";

import type { PageFamily } from "../family";

const RemoveMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Started: {},
  Finished: {},
});

/** An AlertDialog whose action runs until the Finish button in its body ends it. */
const RunningRemoval = Html.component({
  name: "PackedRunningAlertDialog",
  model: Schema.Struct({ open: Schema.Boolean, running: Schema.Boolean }),
  message: RemoveMessage,
}).make({
  init: () => ({ open: false, running: false }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Started: ($) => $.evolve({ running: () => true }),
    Finished: ($) => $.evolve({ running: () => false }),
  },
  view: (h, model) =>
    AlertDialog(h, {
      props: { open: model.open },
      locale: "nb-NO",
      isPerformingAction: model.running,
      onEmit: {
        RequestedOpen: () => RemoveMessage.Requested({ open: true }),
        RequestedClose: () => RemoveMessage.Requested({ open: false }),
        Settled: () => undefined,
      },
      view: (alert) =>
        h.div.children(
          alert.trigger(h.button).children("Fjern måler"),
          alert.content(
            { title: "Fjerne måleren?", actionLabel: "Fjern", onAction: RemoveMessage.Started() },
            "Måleren fjernes fra avtalen.",
            h.button.attr("type", "button").on("click", RemoveMessage.Finished()).children("Avslutt")
          )
        ),
    }),
});

/** The AlertDialog with a running action, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => RunningRemoval(h, {}) };
