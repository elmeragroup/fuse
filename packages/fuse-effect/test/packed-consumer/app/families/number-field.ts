import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { NumberField } from "@elmeragroup/fuse-effect/number-field";

import type { PageFamily } from "../family";

const QuantityMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.NullOr(Schema.Finite) },
  Committed: { value: Schema.NullOr(Schema.Finite) },
});

/** A NumberField labeled "Packs", from 0 to 3, with the last value it committed and a check once it has. */
const Quantity = Html.component({
  name: "PackedNumberField",
  model: Schema.Struct({ value: Schema.NullOr(Schema.Finite), committed: Schema.String }),
  message: QuantityMessage,
}).make({
  init: () => ({ value: 2, committed: "" }),
  update: {
    Updated: ($, { value }) => $.evolve({ value: () => value }),
    Committed: ($, { value }) => $.evolve({ committed: () => String(value) }),
  },
  view: (h, model) =>
    h.div.children(
      NumberField(h, {
        props: { value: model.value, min: 0, max: 3, name: "packs" },
        onEmit: {
          Updated: ({ value }) => QuantityMessage.Updated({ value }),
          Committed: ({ value }) => QuantityMessage.Committed({ value }),
        },
        label: "Packs",
        description: "Whole packs only.",
        success: model.committed !== "",
        view: (parts) =>
          parts
            .root(h.div)
            .children(
              parts
                .group(h.div)
                .children(
                  parts.input(h.input),
                  parts.denomination(h.div).children("pcs"),
                  parts.steppers(h.div)
                )
            ),
      }),
      h.output.attr("aria-label", "Committed packs").children(model.committed)
    ),
});

/** The number field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Quantity(h, {}) };
