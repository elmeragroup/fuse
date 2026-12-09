import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Attachment, AttachmentGroup } from "@elmeragroup/fuse-effect/attachment";

import type { PageFamily } from "../family";

const AttachmentMessage = UiSchema.TaggedEnum({ Removed: {} });

/** A group named "Packed files" of one attachment whose remove action counts its presses. */
const AttachmentPart = Html.component({
  name: "PackedAttachment",
  model: Schema.Struct({ removed: Schema.Finite }),
  message: AttachmentMessage,
}).make({
  init: () => ({ removed: 0 }),
  update: { Removed: ($) => $.evolve({ removed: (removed) => removed + 1 }) },
  view: (h, model) =>
    h.div.children(
      AttachmentGroup(h, {
        "aria-label": "Packed files",
        view: (group) => [
          Attachment(h, {
            view: (file) =>
              group
                .item(file.root(h.div))
                .children(
                  file.content(h.div).children(file.title(h.span).children("packed.pdf")),
                  file
                    .actions(h.div)
                    .children(
                      file
                        .action({ label: "Remove packed.pdf", onPress: AttachmentMessage.Removed() })
                        .children("×")
                    )
                ),
          }),
        ],
      }),
      h.output.attr("aria-label", "Packed removed").children(String(model.removed))
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => AttachmentPart(h, {}) };
