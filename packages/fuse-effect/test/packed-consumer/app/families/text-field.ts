import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { TextField } from "@elmeragroup/fuse-effect/text-field";

import type { PageFamily } from "../family";

const MeterMessage = UiSchema.TaggedEnum({ UpdatedMeter: { value: Schema.String } });

/**
 * A required card TextField labeled "Måler" with a description beside its input, invalid while
 * empty, whose value lives in the model and shows beside it.
 */
const Meter = Html.component({
  name: "PackedTextField",
  model: Schema.Struct({ meter: Schema.String }),
  message: MeterMessage,
}).make({
  init: () => ({ meter: "" }),
  update: { UpdatedMeter: ($, { value }) => $.evolve({ meter: value }) },
  view: (h, model) =>
    h.div.children(
      TextField(h, {
        props: { value: model.meter, required: true },
        onUpdate: ({ value }) => MeterMessage.UpdatedMeter({ value }),
        element: h.input.attr("name", "meter"),
        label: "Måler",
        description: "kWh",
        variant: "card",
        invalid: model.meter === "",
      }),
      h.output.attr("aria-label", "Meter").children(model.meter)
    ),
});

/** The TextField, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Meter(h, {}) };
