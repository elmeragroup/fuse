import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Loader } from "@elmeragroup/fuse-effect/loader";

import type { PageFamily } from "../family";

const LoaderMessage = UiSchema.TaggedEnum({ ToggledLoader: {} });

/**
 * A Loader with the default label of the page's LocaleProvider, drawn only while its button is on.
 * Its spinner turns forever, and other checks wait for every animation on the page to finish.
 */
const PackedLoader = Html.component({
  name: "PackedLoader",
  model: Schema.Struct({ shown: Schema.Boolean }),
  message: LoaderMessage,
}).make({
  init: () => ({ shown: false }),
  update: { ToggledLoader: ($) => $.evolve({ shown: !$.model.shown }) },
  view: (h, model) =>
    h.div.children(
      h.button
        .attrs({ type: "button", "aria-pressed": model.shown ? "true" : "false" })
        .on("click", () => LoaderMessage.ToggledLoader())
        .children("Vis laster"),
      model.shown ? Loader(h).attr("data-testid", "pakket-laster") : null
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => PackedLoader(h, {}) };
