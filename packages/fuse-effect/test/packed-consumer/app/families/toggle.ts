import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Toggle } from "@elmeragroup/fuse-effect/toggle";

import type { PageFamily } from "../family";

const ToggleMessage = UiSchema.TaggedEnum({ ToggledItalic: { pressed: Schema.Boolean } });

/** An "Italic" toggle whose value lives in the model. */
const ItalicToggle = Html.component({
  name: "PackedToggle",
  model: Schema.Struct({ italic: Schema.Boolean }),
  message: ToggleMessage,
}).make({
  init: () => ({ italic: false }),
  update: { ToggledItalic: ($, { pressed }) => $.evolve({ italic: pressed }) },
  view: (h, model) =>
    Toggle(h, {
      props: { pressed: model.italic },
      onToggle: ({ pressed }) => ToggleMessage.ToggledItalic({ pressed }),
      variant: "outline",
    }).children("Italic"),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => ItalicToggle(h, {}) };
