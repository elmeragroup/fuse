import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { Textarea } from "@elmeragroup/fuse-effect/textarea";

import type { PageFamily } from "../family";

const NotesMessage = UiSchema.TaggedEnum({ UpdatedNotes: { value: Schema.String } });

/** A Textarea named "Merknad" by its Field label, whose value lives in the model and shows beside it. */
const Notes = Html.component({
  name: "PackedTextarea",
  model: Schema.Struct({ notes: Schema.String }),
  message: NotesMessage,
}).make({
  init: () => ({ notes: "" }),
  update: { UpdatedNotes: ($, { value }) => $.evolve({ notes: value }) },
  view: (h, model) =>
    h.div.children(
      Field(h, {
        view: (field) =>
          field.root(h.div).children(
            field.label(h.label).children("Merknad"),
            Textarea(h, {
              element: field.control(h.textarea),
              props: { value: model.notes },
              onUpdate: ({ value }) => NotesMessage.UpdatedNotes({ value }),
            })
          ),
      }),
      h.output.attr("aria-label", "Notes").children(model.notes)
    ),
});

/** The Textarea, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Notes(h, {}) };
