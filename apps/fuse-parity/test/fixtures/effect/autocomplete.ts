// The Autocomplete. Parity, looks and the other parity suites mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Autocomplete } from "@elmeragroup/fuse-effect/autocomplete";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The autocomplete fixture's suggestions, in the order it draws them. */
export const AUTOCOMPLETE_TAGS = [
  { value: "effect", label: "effect" },
  { value: "schema", label: "schema" },
  { value: "stream", label: "stream" },
] as const;

const AutocompleteMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Updated: { value: Schema.String },
});

/** A Fuse autocomplete named "Tag" with its caret and clear buttons: three suggestions and the empty row. */
const AutocompleteFixture = Html.component({
  name: "AutocompleteFixture",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: AutocompleteMessage,
}).make({
  init: () => ({ open: false, value: "" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open }),
    Updated: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) =>
    Autocomplete(h, {
      props: { open: model.open, value: model.value, items: AUTOCOMPLETE_TAGS },
      onEmit: {
        RequestedOpen: () => AutocompleteMessage.Requested({ open: true }),
        RequestedClose: () => AutocompleteMessage.Requested({ open: false }),
        Updated: ({ value }) => AutocompleteMessage.Updated({ value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (autocomplete) =>
        // A 240px column, so the popup takes the field box's width inside the viewport.
        h.div.attr("style", "width: 240px").children(
          autocomplete.inputWithButtons(h.input.attr("aria-label", "Tag"), {
            showTrigger: true,
            showClear: true,
          }),
          autocomplete.content(
            {},
            autocomplete.emptyRow(h.div),
            autocomplete
              .list(h.div)
              .children(
                ...autocomplete.items.map(({ value }) => autocomplete.itemRow({ element: h.div, value }))
              )
          )
        ),
    }),
});

/**
 * Mounts a closed, empty Fuse autocomplete named "Tag".
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountAutocomplete = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AutocompleteFixture, {}, container, { key }), parent);
