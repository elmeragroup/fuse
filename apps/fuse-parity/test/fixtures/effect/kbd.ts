// Fuse's Kbd, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Kbd, KbdGroup } from "@elmeragroup/fuse-effect/kbd";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** One key cap and a two-key combination. */
const KbdFixture = Html.component({
  name: "KbdFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Kbd(h).children("Esc"),
      " ",
      KbdGroup(h).children(Kbd(h).children("⌘"), Kbd(h).children("K"))
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountKbd = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(KbdFixture, {}, container, { key }), parent);
