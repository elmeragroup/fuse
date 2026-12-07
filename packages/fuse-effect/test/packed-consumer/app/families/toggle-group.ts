import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ToggleGroup } from "@elmeragroup/fuse-effect/toggle-group";

import type { PageFamily } from "../family";

const GroupMessage = UiSchema.TaggedEnum({ Aligned: { value: Schema.Array(Schema.String) } });

const ALIGNMENTS = ["Align start", "Align end"];

/** A segmented "Text alignment" group whose value lives in the model. */
const Alignment = Html.component({
  name: "PackedToggleGroup",
  model: Schema.Struct({ align: Schema.Array(Schema.String) }),
  message: GroupMessage,
}).make({
  init: () => ({ align: ["Align start"] }),
  update: { Aligned: ($, { value }) => $.evolve({ align: value }) },
  view: (h, model) =>
    ToggleGroup(h, {
      props: { value: model.align, items: ALIGNMENTS.map((value) => ({ value })) },
      onEmit: { Toggled: ({ value }) => GroupMessage.Aligned({ value }) },
      spacing: 0,
      variant: "outline",
      view: (group) =>
        group
          .root(h.div.attr("aria-label", "Text alignment"))
          .children(ALIGNMENTS.map((value) => group.item({ element: h.button, value }).children(value))),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => Alignment(h, {}) };
