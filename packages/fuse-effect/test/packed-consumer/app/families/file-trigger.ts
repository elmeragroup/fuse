import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { FileTrigger } from "@elmeragroup/fuse-effect/file-trigger";

import type { PageFamily } from "../family";

const TriggerMessage = UiSchema.TaggedEnum({
  PickedFile: { names: Schema.Array(Schema.String) },
  RejectedFile: { reason: Schema.String },
});

/** A single-file FileTrigger for PDFs, a folder FileTrigger, and what the last pick delivered. */
const Trigger = Html.component({
  name: "PackedFileTrigger",
  model: Schema.Struct({ outcome: Schema.String }),
  message: TriggerMessage,
}).make({
  init: () => ({ outcome: "None" }),
  update: {
    PickedFile: ($, { names }) => $.evolve({ outcome: () => `Picked ${names.join(", ")}` }),
    RejectedFile: ($, { reason }) => $.evolve({ outcome: () => `Rejected ${reason}` }),
  },
  view: (h, model) =>
    h.div.children(
      FileTrigger(h, {
        props: { accept: [".pdf"] },
        onEmit: {
          Picked: ({ files }) => TriggerMessage.PickedFile({ names: files.map((file) => file.name) }),
          Rejected: ({ reason }) => TriggerMessage.RejectedFile({ reason }),
        },
        variant: "outline",
        view: ({ trigger }) => trigger(h.button).children("Attach invoice"),
      }),
      FileTrigger(h, {
        key: "folder",
        props: { directory: true },
        onEmit: {
          Picked: ({ files }) => TriggerMessage.PickedFile({ names: files.map((file) => file.name) }),
          Rejected: ({ reason }) => TriggerMessage.RejectedFile({ reason }),
        },
        view: ({ trigger }) => trigger(h.button).children("Attach folder"),
      }),
      h.output.attr("aria-label", "Trigger outcome").children(model.outcome)
    ),
});

/** The part after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Trigger(h, {}) };
