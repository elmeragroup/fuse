import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { Slider } from "@elmeragroup/fuse-effect/slider";

import type { PageFamily } from "../family";

const PriceMessage = UiSchema.TaggedEnum({
  Moved: { value: Schema.Array(Schema.Finite) },
  Committed: { value: Schema.Array(Schema.Finite) },
});

/**
 * A range slider named "Pris" in a Field, between 0 and 5 in steps of 0.5, its value in the model
 * and its last commit in an output named "Committed price".
 */
const PriceRange = Html.component({
  name: "PackedPriceRange",
  model: Schema.Struct({ value: Schema.Array(Schema.Finite), committed: Schema.String }),
  message: PriceMessage,
}).make({
  init: () => ({ value: [0.5, 2.5], committed: "" }),
  update: {
    Moved: ($, { value }) => $.evolve({ value: () => value }),
    Committed: ($, { value }) => $.evolve({ committed: () => value.join(" ") }),
  },
  view: (h, model) =>
    h.div.children(
      Field(h, {
        view: (field) =>
          field.root(h.div).children(
            Slider(h, {
              props: { value: model.value, max: 5, step: 0.5 },
              label: "Pris",
              onEmit: {
                Moved: ({ value }) => PriceMessage.Moved({ value: [value].flat() }),
                Committed: ({ value }) => PriceMessage.Committed({ value: [value].flat() }),
              },
              view: (parts) =>
                parts.root(h.div).children(
                  parts
                    .labelRow(h.div)
                    .children(field.label(h.label).children("Pris"), parts.value(h.output)),
                  parts.control(h.div).children(
                    parts.track(h.div).children(parts.indicator(h.div)),
                    ...parts.values.map((_, index) =>
                      parts.thumb({
                        element: h.div,
                        input: h.input.attr("name", `pris-${String(index)}`),
                        index,
                      })
                    )
                  )
                ),
            })
          ),
      }),
      h.output.attr("aria-label", "Committed price").children(model.committed)
    ),
});

/** After the forms, so the page's first click still lands on them. */
export const family: PageFamily = { order: 1000, view: (h) => PriceRange(h, {}) };
