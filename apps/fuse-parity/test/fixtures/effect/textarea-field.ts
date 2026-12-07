// The TextareaField, which draws its own FieldFrame around Fuse's Textarea, as React Fuse's does.
// Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { TextareaField } from "@elmeragroup/fuse-effect/textarea-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TextareaFieldFixtureProps = Schema.Struct({
  value: Schema.String,
  disabled: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  size: Schema.Literals(["default", "sm"]),
  maxLength: Schema.NullOr(Schema.Int),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The TextareaField fixture's props. */
export type TextareaFieldFixtureOptions = typeof TextareaFieldFixtureProps.Type;

/** An enabled, valid, optional default-size field named "Bio" holding a line, with no counter or messages. */
export const TEXTAREA_FIELD_DEFAULTS: TextareaFieldFixtureOptions = {
  value: "Grows wind turbines.",
  disabled: false,
  invalid: false,
  required: false,
  size: "default",
  maxLength: null,
  description: null,
  error: null,
  requiredMessage: null,
};

const TextareaFieldMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/** A Fuse TextareaField labeled "Bio" under the name `bio`, with the fixture's frame options. */
const TextareaFieldFixture = Html.component({
  name: "TextareaFieldFixture",
  props: TextareaFieldFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: TextareaFieldMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const p = h.props;
    return TextareaField(h, {
      props: { value: model.value, disabled: p.disabled, required: p.required },
      onUpdate: ({ value }) => TextareaFieldMessage.Updated({ value }),
      element: h.textarea.attr("name", "bio"),
      label: "Bio",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      invalid: p.invalid,
      size: p.size,
      maxLength: p.maxLength ?? undefined,
    });
  },
});

/**
 * Mounts a Fuse TextareaField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountTextareaField = (options: TextareaFieldFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(TextareaFieldFixture, options, container, { key }),
    parent
  );
