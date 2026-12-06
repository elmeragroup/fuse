// Fuse's Text, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Text } from "@elmeragroup/fuse-effect/text";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A paragraph, a small muted paragraph and an error span. */
const TextFixture = Html.component({
  name: "TextFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Text(h).children(
        "Your invoice for March is ready. It covers the meter readings from the first to the last day."
      ),
      Text(h, { size: "sm", variant: "muted" }).children("Due on the 20th."),
      Text(h, { element: h.span, variant: "destructive", weight: "bold" }).children("Payment failed")
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountText = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TextFixture, {}, container, { key }), parent);
