import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { SearchField } from "@elmeragroup/fuse-effect/search-field";

import type { PageFamily } from "../family";

const SearchMessage = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  Submitted: { value: Schema.String },
});

/** A SearchField labeled "Søk måler" holding "735", with the query it last submitted. */
const Search = Html.component({
  name: "PackedSearchField",
  model: Schema.Struct({ query: Schema.String, submitted: Schema.String }),
  message: SearchMessage,
}).make({
  init: () => ({ query: "735", submitted: "" }),
  update: {
    Updated: ($, { value }) => $.evolve({ query: () => value }),
    Submitted: ($, { value }) => $.evolve({ submitted: () => value }),
  },
  view: (h, model) =>
    h.div.children(
      SearchField(h, {
        props: { value: model.query },
        element: h.input.attr("name", "q"),
        onUpdate: ({ value }) => SearchMessage.Updated({ value }),
        onSubmit: ({ value }) => SearchMessage.Submitted({ value }),
        label: "Søk måler",
      }),
      h.output.attr("aria-label", "Submitted query").children(model.submitted)
    ),
});

/** The search field, after the earlier families. */
export const family: PageFamily = { order: 1000, view: (h) => Search(h, {}) };
