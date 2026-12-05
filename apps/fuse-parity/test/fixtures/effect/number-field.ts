// The NumberField in a Field, laid out as React Fuse's NumberField draws its FieldFrame.
// Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Field } from "@elmeragroup/fuse-effect/field";
import { NumberField } from "@elmeragroup/fuse-effect/number-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount.ts";

/** React Fuse's FieldFrame classes, as a consumer writes them around a Field: core's `fieldFrameVariants`. */
const frame = {
  root: "group flex flex-col gap-1",
  labelRow: "flex items-center justify-between",
  description: "text-pretty",
};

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
});

/** The NumberField fixture's props. */
export type NumberFieldFixtureOptions = typeof NumberFieldFixtureProps.Type;

/** An enabled, valid default-size field named "Quantity" holding 2, with no bounds, unit, description or error. */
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
};

const NumberFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.NullOr(Schema.Finite) } });

/**
 * A Fuse NumberField named "Quantity" in a Fuse Field, with the label in the label row and the
 * Field's root, description and error drawn with React Fuse's FieldFrame classes.
 */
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
    return Field(h, {
      props: {
        invalid: p.invalid ? true : undefined,
        disabled: p.disabled ? true : undefined,
        described: p.description === null ? undefined : true,
      },
      view: (field) =>
        field.root(h.div.class(frame.root)).children(
          h.div.class(frame.labelRow).children(field.label(h.label).children("Quantity")),
          NumberField(h, {
            props: {
              value: model.value,
              min: p.min ?? undefined,
              max: p.max ?? undefined,
              disabled: field.disabled,
              readOnly: p.readOnly,
            },
            onEmit: {
              Updated: ({ value }) => NumberFieldMessage.Updated({ value }),
              Committed: () => undefined,
            },
            size: p.size,
            invalid: p.invalid,
            view: (parts) =>
              parts
                .root(h.div)
                .children(
                  parts
                    .group(h.div)
                    .children(
                      parts.input(field.control(h.input)),
                      p.denomination === null ? null : parts.denomination(h.div).children(p.denomination),
                      parts.steppers(h.div, { fieldName: "Quantity" })
                    )
                ),
          }),
          p.description === null
            ? null
            : field.description(h.p.class(frame.description)).children(p.description),
          p.error === null ? null : field.error(h.div)?.children(p.error)
        ),
    });
  },
});

/**
 * Mounts a Fuse NumberField in a Fuse Field.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountNumberField = (options: NumberFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(NumberFieldFixture, options, container, { key }), parent);
