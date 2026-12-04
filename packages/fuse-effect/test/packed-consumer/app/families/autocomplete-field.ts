import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { AutocompleteField } from "@elmeragroup/fuse-effect/autocomplete-field";

import type { PageFamily } from "../family";

const CITIES = [
  { value: "Oslo", label: "Oslo" },
  { value: "Bergen", label: "Bergen" },
  { value: "Bodø", label: "Bodø" },
] as const;

const CityMessage = UiSchema.TaggedEnum({
  Requested: { open: Schema.Boolean },
  Updated: { value: Schema.String },
});

/**
 * A required AutocompleteField labeled "By", submitted as "city", invalid while it is empty, with a
 * status that counts the matches.
 */
const City = Html.component({
  name: "PackedAutocompleteField",
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: CityMessage,
}).make({
  init: () => ({ open: false, value: "" }),
  update: {
    Requested: ($, { open }) => $.evolve({ open: () => open }),
    Updated: ($, { value }) => $.evolve({ value: () => value }),
  },
  view: (h, model) => {
    const matches = CITIES.filter((city) => city.label.toLowerCase().startsWith(model.value.toLowerCase()));
    return AutocompleteField(h, {
      props: { open: model.open, value: model.value, items: CITIES, name: "city", required: true },
      onEmit: {
        RequestedOpen: () => CityMessage.Requested({ open: true }),
        RequestedClose: () => CityMessage.Requested({ open: false }),
        Updated: ({ value }) => CityMessage.Updated({ value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      label: "By",
      invalid: model.value === "",
      status: model.value === "" ? null : `${String(matches.length)} treff`,
    });
  },
});

/** The autocomplete field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => City(h, {}) };
