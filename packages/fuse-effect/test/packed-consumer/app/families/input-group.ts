import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { InputGroup } from "@elmeragroup/fuse-effect/input-group";

import type { PageFamily } from "../family";

const AmountMessage = UiSchema.TaggedEnum({ UpdatedAmount: { value: Schema.String } });

/** An InputGroup around an input named "Beløp", with a "kr" text addon and an icon button. */
const Amount = Html.component({
  name: "PackedInputGroup",
  model: Schema.Struct({ amount: Schema.String }),
  message: AmountMessage,
}).make({
  init: () => ({ amount: "" }),
  update: { UpdatedAmount: ($, { value }) => $.evolve({ amount: value }) },
  view: (h, model) =>
    InputGroup.Root(h, {
      children: [
        InputGroup.Input(h, {
          element: h.input.attr("aria-label", "Beløp"),
          props: { value: model.amount },
          onUpdate: ({ value }) => AmountMessage.UpdatedAmount({ value }),
        }),
        InputGroup.Addon(h.div, { align: "inline-end" }).children(
          InputGroup.Text(h.span).children("kr"),
          InputGroup.Button(h, {
            size: "icon-sm",
            element: h.button.attr("aria-label", "Kopier beløp"),
          }).children("K")
        ),
      ],
    }),
});

/** The input group, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Amount(h, {}) };
