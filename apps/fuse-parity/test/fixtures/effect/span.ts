// Fuse's Span, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Span } from "@elmeragroup/fuse-effect/span";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** Spans at the default and a large size, and a truncated one that ellipsizes. */
const SpanFixture = Html.component({
  name: "SpanFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Span(h).children("Inline note"),
      Span(h, { size: "lg", variant: "primary" }).children("Large note"),
      // A truncated span ellipsizes only as a block. Inline styles, as the standalone sheets hold
      // only the classes the package draws.
      h.div
        .attr("style", "width: 96px")
        .children(
          Span(h, { truncate: true }).attr("style", "display: block").children("A note too long for its box")
        )
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountSpan = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SpanFixture, {}, container, { key }), parent);
