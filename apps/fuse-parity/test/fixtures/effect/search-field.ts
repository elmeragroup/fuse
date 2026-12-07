// The SearchField, which draws its own FieldFrame and InputGroup, as React Fuse's does. Parity and
// looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { SearchField } from "@elmeragroup/fuse-effect/search-field";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SearchFieldFixtureProps = Schema.Struct({
  value: Schema.String,
  size: Schema.Literals(["default", "sm"]),
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
  invalid: Schema.Boolean,
  required: Schema.Boolean,
  description: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  requiredMessage: Schema.NullOr(Schema.String),
});

/** The SearchField fixture's props. */
export type SearchFieldFixtureOptions = typeof SearchFieldFixtureProps.Type;

/** An enabled, valid, optional default-size field named "Meter search" holding "735", with no messages. */
export const SEARCH_FIELD_DEFAULTS: SearchFieldFixtureOptions = {
  value: "735",
  size: "default",
  disabled: false,
  readOnly: false,
  invalid: false,
  required: false,
  description: null,
  error: null,
  requiredMessage: null,
};

const SearchMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/** A Fuse SearchField labeled "Meter search", with the fixture's frame options. */
const SearchFieldFixture = Html.component({
  name: "SearchFieldFixture",
  props: SearchFieldFixtureProps,
  model: Schema.Struct({ value: Schema.String }),
  message: SearchMessage,
}).make({
  init: ({ props }) => ({ value: props.value }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) => {
    const p = h.props;
    return SearchField(h, {
      props: { value: model.value, disabled: p.disabled, readOnly: p.readOnly, required: p.required },
      element: h.input.attr("name", "q"),
      onUpdate: ({ value }) => SearchMessage.Updated({ value }),
      label: "Meter search",
      description: p.description ?? undefined,
      errorMessage: p.error ?? undefined,
      requiredMessage: p.requiredMessage ?? undefined,
      invalid: p.invalid,
      size: p.size,
    });
  },
});

/**
 * Mounts a Fuse SearchField.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSearchField = (options: SearchFieldFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SearchFieldFixture, options, container, { key }), parent);
