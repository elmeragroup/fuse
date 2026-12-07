// Fuse's Link, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Link } from "@elmeragroup/fuse-effect/link";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** Links in a sentence: underlined, underlined on hover, and the error variant. */
const LinkFixture = Html.component({
  name: "LinkFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.p.children(
      "Read ",
      Link(h).attr("href", "#help").children("the invoice help articles"),
      ", see the ",
      Link(h, { underline: "hover", variant: "primary" }).attr("href", "#terms").children("terms"),
      " or ",
      Link(h, { variant: "error", weight: "bold" }).attr("href", "#failed").children("the failed payment"),
      "."
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountLink = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(LinkFixture, {}, container, { key }), parent);
