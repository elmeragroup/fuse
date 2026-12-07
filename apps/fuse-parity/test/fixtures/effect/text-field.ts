// The TextField, which draws its own FieldFrame around Fuse's Input, as React Fuse's does. Parity
// and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { TextField } from "@elmeragroup/fuse-effect/text-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TextFieldFixtureProps = Schema.Struct({
  value: Schema.String,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  variant: Schema.NullOr(Schema.Literals(["card", "inline"])),
  icon: Schema.Boolean,
  hidden: Schema.Boolean,
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
  pending: Schema.Boolean,
  success: Schema.Boolean,
});

/** The TextField fixture's props. */
export type TextFieldFrameFixtureOptions = typeof TextFieldFixtureProps.Type;

/**
 * An enabled, valid, optional, idle default-size plain field named "Email" holding
 * `ada@example.com`, with no icon, description or messages.
 */
export const TEXT_FIELD_DEFAULTS: TextFieldFrameFixtureOptions = {
  value: "ada@example.com",
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  size: "default",
  variant: null,
  icon: false,
  hidden: false,
  description: null,
  error: null,
  requiredMessage: null,
  pending: false,
  success: false,
};

const TextFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/** A Fuse TextField labeled "Email" under the name `email`, with the fixture's frame options. */
const TextFieldFrameFixture = Html.component({
  name: "TextFieldFrameFixture",
  props: TextFieldFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: TextFieldMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const p = h.props;
    return TextField(h, {
      props: { value: model.value, disabled: p.disabled, readOnly: p.readOnly, required: p.required },
      onUpdate: ({ value }) => TextFieldMessage.Updated({ value }),
      element: h.input.attr("name", "email"),
      label: "Email",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      pending: p.pending,
      success: p.success,
      invalid: p.invalid,
      size: p.size,
      variant: p.variant ?? undefined,
      icon: p.icon ? h.span.attr("aria-hidden", "true").children("@") : undefined,
      hidden: p.hidden,
    });
  },
});

/**
 * Mounts a Fuse TextField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTextFieldFrame = (options: TextFieldFrameFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(TextFieldFrameFixture, options, container, { key }),
    parent
  );
