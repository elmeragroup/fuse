import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ComboboxField } from "@elmeragroup/fuse-effect/combobox-field";

import type { PageFamily } from "../family";

const METERS = [
  { value: "main", label: "Hovedmåler" },
  { value: "cabin", label: "Hytte" },
] as const;

const MeterMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
  Typed: { text: Schema.String },
});

/**
 * A required ComboboxField labeled "Måler", submitted as "meter", invalid while it is empty, as a
 * consumer's rule for a required choice marks it.
 */
const Meter = Html.component({
  name: "PackedComboboxField",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String), text: Schema.String }),
  message: MeterMessage,
}).make({
  init: () => ({ open: false, value: null, text: "" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Picked: ($, { value }) => $.evolve({ value: () => value }),
    Typed: ($, { text }) => $.evolve({ text: () => text }),
  },
  view: (h, model) =>
    ComboboxField(h, {
      props: {
        open: model.open,
        value: model.value,
        inputValue: model.text,
        items: METERS,
        name: "meter",
        required: true,
      },
      onEmit: {
        RequestedOpen: () => MeterMessage.Requested({ open: true }),
        RequestedClose: () => MeterMessage.Requested({ open: false }),
        Picked: ({ value }) => MeterMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        RequestedInputValue: ({ inputValue }) => MeterMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      label: "Måler",
      description: "Velg måleren avlesningen gjelder.",
      invalid: model.value === null,
    }),
});

/** The combobox field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Meter(h, {}) };
