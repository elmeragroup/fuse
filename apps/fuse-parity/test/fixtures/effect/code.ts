// Fuse's Code, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Code } from "@elmeragroup/fuse-effect/code";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";
import { CODE_SNIPPET } from "./code-snippet";

/** A named JSX snippet and an unnamed line, on the card fill. */
const CodeFixture = Html.component({
  name: "CodeFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .class("bg-card")
      .children(
        Code(h, { code: CODE_SNIPPET }).attr("aria-label", "Order snippet"),
        Code(h, { code: "const unnamed = true;" })
      ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCode = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CodeFixture, {}, container, { key }), parent);
