import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Checkbox } from "@elmeragroup/fuse-effect/checkbox";

import type { PageFamily } from "../family";

const TermsMessage = UiSchema.TaggedEnum({ Toggled: { checked: Schema.Boolean } });

/** A Fuse checkbox named "Accept the packed terms" by the label around it. */
const Terms = Html.component({
  name: "PackedCheckbox",
  model: Schema.Struct({ checked: Schema.Boolean }),
  message: TermsMessage,
}).make({
  init: () => ({ checked: false }),
  update: { Toggled: ($, { checked }) => $.evolve({ checked }) },
  view: (h, model) =>
    h.label.children(
      Checkbox(h, {
        props: { checked: model.checked },
        onEmit: { Toggled: ({ checked }) => TermsMessage.Toggled({ checked }) },
        view: (checkbox) => checkbox.root(h.button).children(checkbox.indicator(h.span)),
      }),
      "Accept the packed terms"
    ),
});

/** The part after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Terms(h, {}) };
