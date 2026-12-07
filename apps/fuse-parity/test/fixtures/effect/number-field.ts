// The NumberField, which draws its own FieldFrame, as React Fuse's does. Parity and looks mount this
// fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { NumberField } from "@elmeragroup/fuse-effect/number-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const NumberFieldFixtureProps = Schema.Struct({
  value: Schema.NullOr(Schema.Finite),
  min: Schema.NullOr(Schema.Finite),
  max: Schema.NullOr(Schema.Finite),
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  denomination: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  pending: Schema.Boolean,
  success: Schema.Boolean,
  required: Schema.Boolean,
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The NumberField fixture's props. */
export type NumberFieldFixtureOptions = typeof NumberFieldFixtureProps.Type;

/**
 * An enabled, valid, optional, idle default-size field named "Quantity" holding 2, with no bounds,
 * unit, description or messages.
 */
export const NUMBER_FIELD_DEFAULTS: NumberFieldFixtureOptions = {
  value: 2,
  min: null,
  max: null,
  disabled: false,
  readOnly: false,
  invalid: false,
  size: "default",
  denomination: null,
  description: null,
  error: null,
  pending: false,
  success: false,
  required: false,
  requiredMessage: null,
};

const NumberFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.NullOr(Schema.Finite) } });

/** A Fuse NumberField labeled "Quantity", with the fixture's frame options. */
const NumberFieldFixture = Html.component({
  name: "NumberFieldFixture",
  props: NumberFieldFixtureProps,
  model: Schema.Struct({ value: Schema.NullOr(Schema.Finite) }),
  message: NumberFieldMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const p = h.props;
    return NumberField(h, {
      props: {
        value: model.value,
        min: p.min ?? undefined,
        max: p.max ?? undefined,
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        Updated: ({ value }) => NumberFieldMessage.Updated({ value }),
        Committed: () => undefined,
      },
      label: "Quantity",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      pending: p.pending,
      success: p.success,
      size: p.size,
      invalid: p.invalid,
      view: (parts) =>
        parts
          .root(h.div)
          .children(
            parts
              .group(h.div)
              .children(
                parts.input(h.input),
                p.denomination === null ? null : parts.denomination(h.div).children(p.denomination),
                parts.steppers(h.div)
              )
          ),
    });
  },
});

/**
 * Mounts a Fuse NumberField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountNumberField = (options: NumberFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(NumberFieldFixture, options, container, { key }), parent);
