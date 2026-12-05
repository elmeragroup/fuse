import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { PhoneNumberField } from "@elmeragroup/fuse-effect/phone-number-field";

import type { PageFamily } from "../family";

const PhoneMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  RequestedOpen: {},
  RequestedClose: {},
});

/** A PhoneNumberField labeled "Mobile", named "phone", whose number and popup live in the model. */
const Phone = Html.component({
  name: "PackedPhoneNumberField",
  model: Schema.Struct({ value: Schema.String, open: Schema.Boolean }),
  message: PhoneMessage,
}).make({
  init: () => ({ value: "", open: false }),
  update: {
    Updated: ($, { value }) => $.evolve({ value }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    h.form.attr("aria-label", "Phone form").children(
      PhoneNumberField(h, {
        props: { value: model.value, open: model.open, name: "phone" },
        onEmit: {
          Updated: ({ value }) => PhoneMessage.Updated({ value }),
          UpdatedCountry: () => undefined,
          RequestedOpen: () => PhoneMessage.RequestedOpen(),
          RequestedClose: () => PhoneMessage.RequestedClose(),
        },
        label: "Mobile",
      })
    ),
});

/** The phone field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Phone(h, {}) };
