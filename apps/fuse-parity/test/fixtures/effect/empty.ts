// Fuse's Empty, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Empty } from "@elmeragroup/fuse-effect/empty";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** An outlined empty state with an icon, a title, a description and an action. */
const EmptyFixture = Html.component({
  name: "EmptyFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Empty.Root(h, { variant: "outline" }).children(
      Empty.Header(h).children(
        Empty.Media(h, { variant: "icon" }).children("0"),
        Empty.Title(h).children("No orders yet"),
        Empty.Description(h).children("Orders you create will show up here.")
      ),
      Empty.Content(h).children(h.button.attr("type", "button").children("Create order"))
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountEmpty = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(EmptyFixture, {}, container, { key }), parent);
