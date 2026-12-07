import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { TextareaField } from "@elmeragroup/fuse-effect/textarea-field";

import type { PageFamily } from "../family";

const BioMessage = UiSchema.TaggedEnum({ UpdatedBio: { value: Schema.String } });

/** A TextareaField labeled "Om deg" that takes 40 characters, whose value lives in the model. */
const Bio = Html.component({
  name: "PackedTextareaField",
  model: Schema.Struct({ bio: Schema.String }),
  message: BioMessage,
}).make({
  init: () => ({ bio: "" }),
  update: { UpdatedBio: ($, { value }) => $.evolve({ bio: value }) },
  view: (h, model) =>
    TextareaField(h, {
      props: { value: model.bio },
      onUpdate: ({ value }) => BioMessage.UpdatedBio({ value }),
      element: h.textarea.attr("name", "bio"),
      label: "Om deg",
      maxLength: 40,
    }),
});

/** The TextareaField, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Bio(h, {}) };
