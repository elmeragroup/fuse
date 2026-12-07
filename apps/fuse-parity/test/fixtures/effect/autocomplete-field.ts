// The AutocompleteField, which draws its own FieldFrame around Fuse's Autocomplete, as React Fuse's
// draws its FieldFrame. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { AutocompleteField } from "@elmeragroup/fuse-effect/autocomplete-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The fixture's fruits, in the order it draws them. */
export const AUTOCOMPLETE_FIELD_FRUITS = ["Apple", "Banana", "Cherry"] as const;

const AutocompleteFieldFixtureProps = Schema.Struct({
  value: Schema.String,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  showTrigger: Schema.Boolean,
  showClear: Schema.Boolean,
  status: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The AutocompleteField fixture's props. */
export type AutocompleteFieldFixtureOptions = typeof AutocompleteFieldFixtureProps.Type;

/**
 * An enabled, valid, optional field named "Fruit" holding "Ban", with no buttons, status,
 * description or messages.
 */
export const AUTOCOMPLETE_FIELD_DEFAULTS: AutocompleteFieldFixtureOptions = {
  value: "Ban",
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  showTrigger: false,
  showClear: false,
  status: null,
  description: null,
  error: null,
  requiredMessage: null,
};

const AutocompleteFieldMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Updated: { value: Schema.String },
});

/** A Fuse AutocompleteField labeled "Fruit" over three fruits, submitted as "fruit", with the fixture's options. */
const AutocompleteFieldFixture = Html.component({
  name: "AutocompleteFieldFixture",
  props: AutocompleteFieldFixtureProps,
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: AutocompleteFieldMessage,
}).make({
  init: ({ props }) => ({ open: false, value: props.value }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Updated: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) => {
    const p = h.props;
    return AutocompleteField(h, {
      props: {
        open: model.open,
        value: model.value,
        items: AUTOCOMPLETE_FIELD_FRUITS.map((fruit) => ({ value: fruit, label: fruit })),
        name: "fruit",
        disabled: p.disabled,
        readOnly: p.readOnly,
        required: p.required,
      },
      onEmit: {
        RequestedOpen: () => AutocompleteFieldMessage.Requested({ open: true }),
        RequestedClose: () => AutocompleteFieldMessage.Requested({ open: false }),
        Updated: ({ value }) => AutocompleteFieldMessage.Updated({ value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      label: "Fruit",
      input: h.input.attr("placeholder", "Type a fruit"),
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      invalid: p.invalid,
      showTrigger: p.showTrigger,
      showClear: p.showClear,
      status: p.status,
    });
  },
});

/**
 * Mounts a Fuse AutocompleteField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountAutocompleteField = (options: AutocompleteFieldFixtureOptions, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(AutocompleteFieldFixture, options, container, { key }),
    parent
  );
