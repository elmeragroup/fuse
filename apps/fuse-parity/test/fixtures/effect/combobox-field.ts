// The ComboboxField, which draws its own FieldFrame around Fuse's Combobox, as React Fuse's draws
// its FieldFrame. Parity and looks mount this fixture from here.
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ComboboxField } from "@elmeragroup/fuse-effect/combobox-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The fixture's fruits, in the order it draws them. */
export const COMBOBOX_FIELD_FRUITS = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
] as const;

const ComboboxFieldFixtureProps = Schema.Struct({
  value: Schema.NullOr(Schema.String),
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  showClear: Schema.Boolean,
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The ComboboxField fixture's props. */
export type ComboboxFieldFixtureOptions = typeof ComboboxFieldFixtureProps.Type;

/**
 * An enabled, valid, optional field named "Fruit" holding Banana, with its caret and
 * no description or messages.
 */
export const COMBOBOX_FIELD_DEFAULTS: ComboboxFieldFixtureOptions = {
  value: "banana",
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  showClear: false,
  description: null,
  error: null,
  requiredMessage: null,
};

const ComboboxFieldMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Picked: { value: Schema.NullOr(Schema.String) },
  Typed: { text: Schema.String },
});

const labelOf = (value: string | null): string =>
  COMBOBOX_FIELD_FRUITS.find((fruit) => fruit.value === value)?.label ?? "";

/** A Fuse ComboboxField labeled "Fruit" over three fruits, submitted as "fruit", with the fixture's options. */
const ComboboxFieldFixture = Html.component({
  name: "ComboboxFieldFixture",
  props: ComboboxFieldFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String), text: Schema.String }),
  message: ComboboxFieldMessage,
}).make({
  init: ({ props }) => ({ open: false, value: props.value, text: labelOf(props.value) }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Picked: ($, { value }) => $.evolve({ value }),
    Typed: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) => {
    const p = h.props;
    return ComboboxField(h, {
      props: {
        open: model.open,
        value: model.value,
        inputValue: model.text,
        items: COMBOBOX_FIELD_FRUITS,
        name: "fruit",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        RequestedOpen: () => ComboboxFieldMessage.Requested({ open: true }),
        RequestedClose: () => ComboboxFieldMessage.Requested({ open: false }),
        Picked: ({ value }) =>
          ComboboxFieldMessage.Picked({ value: Predicate.isString(value) ? value : null }),
        RequestedInputValue: ({ inputValue }) => ComboboxFieldMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      label: "Fruit",
      input: h.input.attr("placeholder", "Choose a fruit"),
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      invalid: p.invalid,
      showClear: p.showClear,
    });
  },
});

/**
 * Mounts a Fuse ComboboxField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountComboboxField = (options: ComboboxFieldFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(ComboboxFieldFixture, options, container, { key }),
    parent
  );
