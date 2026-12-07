// The Breadcrumb trail. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Breadcrumb } from "@elmeragroup/fuse-effect/breadcrumb";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A trail of two links, an ellipsis, a slash separator and the current page, in en-US. */
const BreadcrumbFixture = Html.component({
  name: "BreadcrumbFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Breadcrumb(h, {
      locale: "en-US",
      view: (crumb) =>
        crumb
          .root(h.nav)
          .children(
            crumb
              .list(h.ol)
              .children(
                crumb.item(h.li).children(crumb.link(h.a.attr("href", "#home")).children("Home")),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.ellipsis(h.span)),
                crumb.separator(h.li.children("/")),
                crumb.item(h.li).children(crumb.link(h.a.attr("href", "#orders")).children("Orders")),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.page(h.span).children("Invoice 1042"))
              )
          ),
    }),
});

/**
 * Mounts the Breadcrumb trail.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountBreadcrumb = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(BreadcrumbFixture, {}, container, { key }), parent);
