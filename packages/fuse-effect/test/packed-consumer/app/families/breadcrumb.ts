import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Breadcrumb } from "@elmeragroup/fuse-effect/breadcrumb";

import type { PageFamily } from "../family";

/** A trail of two links and the current page, named from the page's nb-NO provider. */
const Trail = Html.component({
  name: "PackedBreadcrumb",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Breadcrumb(h, {
      view: (crumb) =>
        crumb
          .root(h.nav)
          .children(
            crumb
              .list(h.ol)
              .children(
                crumb.item(h.li).children(crumb.link(h.a.attr("href", "#home")).children("Hjem")),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.ellipsis(h.span)),
                crumb.separator(h.li),
                crumb.item(h.li).children(crumb.page(h.span).children("Faktura 1042"))
              )
          ),
    }),
});

/** The Breadcrumb, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Trail(h, {}) };
