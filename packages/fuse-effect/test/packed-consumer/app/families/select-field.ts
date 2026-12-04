import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { SelectField } from "@elmeragroup/fuse-effect/select-field";

import type { PageFamily } from "../family";

const SHIPPING_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
] as const;

const ShippingMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
});

/**
 * A required SelectField labeled "Shipping", submitted as "delivery", invalid while it is empty, as
 * a consumer's rule for a required choice marks it.
 */
const Shipping = Html.component({
  name: "PackedSelectField",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String) }),
  message: ShippingMessage,
}).make({
  init: () => ({ open: false, value: null }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Picked: ($, { value }) => $.evolve({ value: () => value }),
  },
  view: (h, model) =>
    SelectField(h, {
      props: {
        open: model.open,
        value: model.value,
        items: SHIPPING_OPTIONS,
        placeholder: "Choose delivery",
        name: "delivery",
        required: true,
      },
      onEmit: {
        RequestedOpen: () => ShippingMessage.Requested({ open: true }),
        RequestedClose: () => ShippingMessage.Requested({ open: false }),
        Picked: ({ value }) => ShippingMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        Settled: () => undefined,
      },
      label: "Shipping",
      description: "Express ships the next day.",
      invalid: model.value === null,
    }),
});

/** The select field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Shipping(h, {}) };
