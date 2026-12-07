import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { CheckboxCard } from "@elmeragroup/fuse-effect/checkbox-card";

import type { PageFamily } from "../family";

const PlanMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/** A Fuse CheckboxCard titled "Packed insurance". */
const Plan = Html.component({
  name: "PackedCheckboxCard",
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: PlanMessage,
}).make({
  init: () => ({ checked: false }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    CheckboxCard(h, {
      props: { checked: model.checked },
      onEmit: { Toggled: ({ checked }) => PlanMessage.Toggled({ checked }) },
      title: "Packed insurance",
      tags: ["Popular"],
      description: "Covers the packed page.",
    }),
});

/** The part after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Plan(h, {}) };
