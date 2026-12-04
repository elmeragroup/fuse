import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ActionBar } from "@elmeragroup/fuse-effect/action-bar";

import type { PageFamily } from "../family";

const ActionBarMessage = UiSchema.TaggedEnum({ Selected: {}, Cleared: {} });

/** A "Packed select" button that adds to a selection, and the action bar over it with Clear. */
const ActionBarPart = Html.component({
  name: "PackedActionBar",
  model: Schema.Struct({ count: Schema.Finite }),
  message: ActionBarMessage,
}).make({
  init: () => ({ count: 0 }),
  update: {
    Selected: ($) => $.evolve({ count: (count) => count + 1 }),
    Cleared: ($) => $.evolve({ count: 0 }),
  },
  view: (h, model) =>
    h.div.class("relative h-40").children(
      h.button.attr("type", "button").on("click", ActionBarMessage.Selected()).children("Packed select"),
      ActionBar(h, {
        count: model.count,
        locale: "en-US",
        "aria-label": "Packed bulk actions",
        items: [{ value: "clear" }],
        view: (bar) =>
          bar
            .root(h.div)
            .children(bar.count(h.span), bar.clear({ value: "clear", onPress: ActionBarMessage.Cleared() })),
      })
    ),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => ActionBarPart(h, {}) };
