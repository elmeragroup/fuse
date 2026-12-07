// The SelectField, which draws its own FieldFrame headed by the select's label, as React Fuse's
// draws its FieldFrame. Parity and looks mount this fixture from here.
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { SelectField } from "@elmeragroup/fuse-effect/select-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The fixture's plans, in the order it draws them. */
export const SELECT_FIELD_PLANS = [
  { value: "basic", label: "Basic" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
] as const;

const SelectFieldFixtureProps = Schema.Struct({
  value: Schema.NullOr(Schema.String),
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The SelectField fixture's props. */
export type SelectFieldFixtureOptions = typeof SelectFieldFixtureProps.Type;

/**
 * An enabled, valid, optional default-size field named "Plan" holding Pro, with no description or
 * messages.
 */
export const SELECT_FIELD_DEFAULTS: SelectFieldFixtureOptions = {
  value: "pro",
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  size: "default",
  description: null,
  error: null,
  requiredMessage: null,
};

const SelectFieldMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
});

/** A Fuse SelectField labeled "Plan" over three plans, submitted as "plan", with the fixture's options. */
const SelectFieldFixture = Html.component({
  name: "SelectFieldFixture",
  props: SelectFieldFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String) }),
  message: SelectFieldMessage,
}).make({
  init: ({ props }) => ({ open: false, value: props.value }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Picked: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) => {
    const p = h.props;
    return SelectField(h, {
      props: {
        open: model.open,
        value: model.value,
        items: SELECT_FIELD_PLANS,
        placeholder: "Choose a plan",
        name: "plan",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        RequestedOpen: () => SelectFieldMessage.Requested({ open: true }),
        RequestedClose: () => SelectFieldMessage.Requested({ open: false }),
        Picked: ({ value }) => SelectFieldMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        Settled: () => undefined,
      },
      label: "Plan",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      invalid: p.invalid,
      size: p.size,
    });
  },
});

/**
 * Mounts a Fuse SelectField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSelectField = (options: SelectFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SelectFieldFixture, options, container, { key }), parent);
