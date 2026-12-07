// Fuse's Heading, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Heading } from "@elmeragroup/fuse-effect/heading";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** Headings at levels 1 to 4, with a size, a weight and the uppercase axis. */
const HeadingFixture = Html.component({
  name: "HeadingFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Heading(h, { level: 1 }).children("Order overview"),
      Heading(h).children("Details"),
      Heading(h, { level: 3, size: "sm", font: "semi-bold" }).children("Usage"),
      Heading(h, { level: 4, uppercase: true, variant: "muted" }).children("Period")
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountHeading = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(HeadingFixture, {}, container, { key }), parent);
