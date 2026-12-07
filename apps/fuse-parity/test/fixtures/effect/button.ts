// Button's pending state. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Button } from "@elmeragroup/fuse-effect/button";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A pending Fuse Button named "Saving", which shows the spinner at its leading edge. */
const PendingButtonFixture = Html.component({
  name: "PendingButtonFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.div.children(Button(h, { pending: true }).children("Saving")),
});

/**
 * Mounts a pending Fuse Button named "Saving".
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountPendingButton = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(PendingButtonFixture, {}, container, { key }), parent);
