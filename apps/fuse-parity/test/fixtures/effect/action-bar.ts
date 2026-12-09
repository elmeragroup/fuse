// Fuse's ActionBar for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ActionBar } from "@elmeragroup/fuse-effect/action-bar";
import { Button } from "@elmeragroup/fuse-effect/button";
import { Download, Trash } from "@elmeragroup/fuse-effect/icons";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ActionBarFixtureProps = Schema.Struct({ count: Schema.Finite });

/** The action bar fixture's props. */
export type ActionBarFixtureOptions = typeof ActionBarFixtureProps.Type;

/** Three selected rows. */
export const ACTION_BAR_DEFAULTS: ActionBarFixtureOptions = { count: 3 };

const ActionBarMessage = UiSchema.TaggedEnum({
  Selected: {},
  Cleared: {},
  Deleted: {},
  Exported: {},
});

/**
 * An action bar over a 20rem-tall positioned box, with Clear, a separator and two actions. The
 * selection lives in the model: "Select" adds a row, Clear empties it, and Delete and Export record
 * their presses.
 */
const ActionBarFixture = Html.component({
  name: "ActionBarFixture",
  props: ActionBarFixtureProps,
  model: Schema.Struct({ count: Schema.Finite, pressed: Schema.Array(Schema.String) }),
  message: ActionBarMessage,
}).make({
  init: ({ props }) => ({ count: props.count, pressed: [] }),
  update: {
    Selected: ($) => $.evolve({ count: (count) => count + 1 }),
    Cleared: ($) => $.evolve({ count: 0 }),
    Deleted: ($) => $.evolve({ pressed: (pressed) => [...pressed, "delete"] }),
    Exported: ($) => $.evolve({ pressed: (pressed) => [...pressed, "export"] }),
  },
  view: (h, model) =>
    h.div.children(
      Button(h, { onPress: ActionBarMessage.Selected() }).children("Select"),
      h.output.attr("aria-label", "Pressed").children(model.pressed.join(",")),
      h.div.class("relative h-80 w-[36rem]").children(
        ActionBar(h, {
          count: model.count,
          items: [{ value: "clear" }, { value: "delete" }, { value: "export" }],
          view: (bar) =>
            bar
              .root(h.div)
              .children(
                bar.count(h.span),
                bar.clear({ value: "clear", onPress: ActionBarMessage.Cleared() }),
                bar.separator(h.div),
                bar
                  .button({ element: h.button, value: "delete", onPress: ActionBarMessage.Deleted() })
                  .children(
                    Trash(h, { element: h.svg.attr("data-icon", "inline-start") }),
                    bar.buttonLabel(h.span).children("Delete")
                  ),
                bar
                  .button({ element: h.button, value: "export", onPress: ActionBarMessage.Exported() })
                  .children(
                    Download(h, { element: h.svg.attr("data-icon", "inline-start") }),
                    bar.buttonLabel(h.span).children("Export")
                  )
              ),
        })
      )
    ),
});

/**
 * Mounts a Fuse action bar.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the bar before the test ends.
 */
export const mountActionBar = (options: ActionBarFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ActionBarFixture, options, container, { key }), parent);
