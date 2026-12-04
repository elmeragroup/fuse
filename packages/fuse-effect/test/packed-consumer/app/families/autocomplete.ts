import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Autocomplete } from "@elmeragroup/fuse-effect/autocomplete";

import type { PageFamily } from "../family";

const TagMessage = UiSchema.TaggedEnum({
  RequestedTags: { open: Schema.Boolean },
  UpdatedTag: { value: Schema.String },
});

/** An Autocomplete named "Emne" under a clipping ancestor, with its text beside it. */
const Tag = Html.component({
  name: "PackedAutocomplete",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: TagMessage,
}).make({
  init: () => ({ open: false, value: "" }),
  update: {
    RequestedTags: ($, { open }) => $.evolve({ open }),
    UpdatedTag: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) =>
    h.div.children(
      // A clipping ancestor 40px tall, which a popup outside the top layer could not leave.
      h.div.attr("style", "overflow: hidden; width: 240px; height: 40px").children(
        Autocomplete(h, {
          props: {
            open: model.open,
            value: model.value,
            items: [
              { value: "effect", label: "effect" },
              { value: "schema", label: "schema" },
              { value: "stream", label: "stream" },
            ],
          },
          onEmit: {
            RequestedOpen: () => TagMessage.RequestedTags({ open: true }),
            RequestedClose: () => TagMessage.RequestedTags({ open: false }),
            Updated: ({ value }) => TagMessage.UpdatedTag({ value }),
            Highlighted: () => undefined,
            Settled: () => undefined,
          },
          view: (autocomplete) =>
            h.div.children(
              autocomplete.inputWithButtons(h.input.attr("aria-label", "Emne")),
              autocomplete.content(
                {},
                autocomplete.emptyRow(h.div),
                autocomplete
                  .list(h.div)
                  .children(
                    ...autocomplete.items.map(({ value }) => autocomplete.itemRow({ element: h.div, value }))
                  )
              )
            ),
        })
      ),
      h.output.attr("aria-label", "Tag text").children(model.value)
    ),
});

/** The Autocomplete, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Tag(h, {}) };
