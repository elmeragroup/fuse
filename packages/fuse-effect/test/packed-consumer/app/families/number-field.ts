import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { NumberField } from "@elmeragroup/fuse-effect/number-field";

import type { PageFamily } from "../family";

const QuantityMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.NullOr(Schema.Finite) },
  Committed: { value: Schema.NullOr(Schema.Finite) },
});

/** A NumberField in a Field, from 0 to 3, with the last value it committed. */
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
      Field(h, {
        view: (field) =>
          field.root(h.div).children(
            field.label(h.label).children("Packs"),
            NumberField(h, {
              props: { value: model.value, min: 0, max: 3, name: "packs" },
              onEmit: {
                Updated: ({ value }) => QuantityMessage.Updated({ value }),
                Committed: ({ value }) => QuantityMessage.Committed({ value }),
              },
              view: (parts) =>
                parts
                  .root(h.div)
                  .children(
                    parts
                      .group(h.div)
                      .children(
                        parts.input(field.control(h.input)),
                        parts.denomination(h.div).children("pcs"),
                        parts.steppers(h.div, { fieldName: "Packs" })
                      )
                  ),
            })
          ),
      }),
      h.output.attr("aria-label", "Committed packs").children(model.committed)
    ),
});

/** The number field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Quantity(h, {}) };
