import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { RadioGroup } from "@elmeragroup/fuse-effect/radio-group";

import type { PageFamily } from "../family";

const DELIVERIES = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "pickup", label: "Pickup" },
] as const;

const DeliveryMessage = UiSchema.TaggedEnum({ PickedDelivery: { value: Schema.String } });

/** A radio group under the legend "Delivery", of labeled rows, with the picked value beside it. */
const Delivery = Html.component({
  name: "PackedDelivery",
  model: Schema.Struct({ delivery: Schema.NullOr(Schema.String) }),
  message: DeliveryMessage,
}).make({
  init: () => ({ delivery: null }),
  update: { PickedDelivery: ($, { value }) => $.evolve({ delivery: value }) },
  view: (h, model) =>
    h.div.children(
      RadioGroup(h, {
        props: { value: model.delivery, items: DELIVERIES.map(({ value }) => ({ value })), name: "delivery" },
        onEmit: { Picked: ({ value }) => DeliveryMessage.PickedDelivery({ value }) },
        label: "Delivery",
        view: (group) =>
          group
            .root(h.div)
            .children(DELIVERIES.map(({ value, label }) => group.radioRow({ element: h.div, value }, label))),
      }),
      h.output.attr("aria-label", "Delivery picked").children(model.delivery ?? "none")
    ),
});

/** The radio group, after the families before it. */
export const family: PageFamily = { order: 1000, view: (h) => Delivery(h, {}) };
