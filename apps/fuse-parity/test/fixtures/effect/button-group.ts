// Fuse's ButtonGroup for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Button } from "@elmeragroup/fuse-effect/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@elmeragroup/fuse-effect/button-group";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ButtonGroupFixtureProps = Schema.Struct({ orientation: Schema.Literals(["horizontal", "vertical"]) });

/** The button group fixture's props. */
export type ButtonGroupFixtureOptions = typeof ButtonGroupFixtureProps.Type;

/** A horizontal group. */
export const BUTTON_GROUP_DEFAULTS: ButtonGroupFixtureOptions = { orientation: "horizontal" };

/** A group named "Amount": a text segment, two outline Buttons and two filled Buttons split by a separator. */
const ButtonGroupFixture = Html.component({
  name: "ButtonGroupFixture",
  props: ButtonGroupFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const orientation = h.props.orientation;
    return ButtonGroup(h, { orientation, element: h.div.attr("aria-label", "Amount") }).children(
      ButtonGroupText({ element: h.div }).children("NOK"),
      Button(h, { variant: "outline" }).children("Less"),
      Button(h, { variant: "outline" }).children("More"),
      Button(h, { variant: "secondary" }).children("Save"),
      ButtonGroupSeparator(h, { orientation: orientation === "horizontal" ? "vertical" : "horizontal" }),
      Button(h, { variant: "secondary" }).children("Share")
    );
  },
});

/**
 * Mounts a Fuse button group.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the group before the test ends.
 */
export const mountButtonGroup = (options: ButtonGroupFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ButtonGroupFixture, options, container, { key }), parent);
