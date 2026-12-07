import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { FileUpload } from "@elmeragroup/fuse-effect/file-upload";

import type { PageFamily } from "../family";

const UploadMessage = UiSchema.TaggedEnum({
  PickedPhotos: { names: Schema.Array(Schema.String) },
  RejectedPhotos: { reason: Schema.String },
});

/**
 * A FileUpload for images from the back camera, with a dropzone and a description, and what its last
 * pick delivered.
 */
const Upload = Html.component({
  name: "PackedFileUpload",
  model: Schema.Struct({ outcome: Schema.String }),
  message: UploadMessage,
}).make({
  init: () => ({ outcome: "None" }),
  update: {
    PickedPhotos: ($, { names }) => $.evolve({ outcome: () => `Picked ${names.join(", ")}` }),
    RejectedPhotos: ($, { reason }) => $.evolve({ outcome: () => `Rejected ${reason}` }),
  },
  view: (h, model) =>
    h.div.children(
      FileUpload(h, {
        props: { accept: ["image/*"], multiple: true, capture: "environment" },
        onEmit: {
          Picked: ({ files }) => UploadMessage.PickedPhotos({ names: files.map((file) => file.name) }),
          Rejected: ({ reason }) => UploadMessage.RejectedPhotos({ reason }),
          RejectedEntries: ({ reason }) => UploadMessage.RejectedPhotos({ reason }),
        },
        view: (upload) =>
          upload
            .root(h.div)
            .children(
              upload
                .dropzone(h.div)
                .children(
                  upload.trigger(h.button).children("Choose photos"),
                  upload.description(h.p).children("Images only")
                )
            ),
      }),
      h.output.attr("aria-label", "Upload outcome").children(model.outcome)
    ),
});

/** The part after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Upload(h, {}) };
