// The PhoneNumberField, which draws its own FieldFrame, as React Fuse's does. Parity and looks mount
// this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { PhoneNumberField } from "@elmeragroup/fuse-effect/phone-number-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const PhoneNumberFieldFixtureProps = Schema.Struct({
  value: Schema.String,
  /**
   * The countries the field offers, or `null` for every country. One country is shown as plain
   * context.
   */
  countries: Schema.NullOr(Schema.Array(Schema.Literals(["DK", "NO", "SE"]))),
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
});

/** The PhoneNumberField fixture's props. */
export type PhoneNumberFieldFixtureOptions = typeof PhoneNumberFieldFixtureProps.Type;

/** An enabled, valid, closed default-size field named "Mobile" holding a Norwegian number. */
export const PHONE_NUMBER_FIELD_DEFAULTS: PhoneNumberFieldFixtureOptions = {
  value: "+4741234567",
  countries: null,
  open: false,
  disabled: false,
  readOnly: false,
  invalid: false,
  size: "default",
  description: null,
  error: null,
};

const PhoneMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  RequestedOpen: {},
  RequestedClose: {},
});

/** A Fuse PhoneNumberField labeled "Mobile" and named "phone", with the fixture's options. */
const PhoneNumberFieldFixture = Html.component({
  name: "PhoneNumberFieldFixture",
  props: PhoneNumberFieldFixtureProps,
  model: Schema.Struct({ value: Schema.String, open: Schema.Boolean }),
  message: PhoneMessage,
}).make({
  init: ({ props }) => ({ value: props.value, open: props.open }),
  update: {
    Updated: ($, { value }) => $.evolve({ value }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) => {
    const p = h.props;
    return PhoneNumberField(h, {
      props: {
        value: model.value,
        open: model.open,
        name: "phone",
        countries: p.countries ?? undefined,
        disabled: p.disabled,
        readOnly: p.readOnly,
        locale: "en-US",
      },
      onEmit: {
        Updated: ({ value }) => PhoneMessage.Updated({ value }),
        UpdatedCountry: () => undefined,
        RequestedOpen: () => PhoneMessage.RequestedOpen(),
        RequestedClose: () => PhoneMessage.RequestedClose(),
      },
      label: "Mobile",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      invalid: p.invalid,
      size: p.size,
    });
  },
});

/**
 * Mounts a Fuse PhoneNumberField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountPhoneNumberField = (options: PhoneNumberFieldFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(PhoneNumberFieldFixture, options, container, { key }),
    parent
  );
