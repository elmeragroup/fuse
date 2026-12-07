import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { Toolbar } from "@elmeragroup/fuse-effect/toolbar";

import type { PageFamily } from "../family";

/** An "Invoice" toolbar: Print and Mail, a separator, and a disabled Void. */
const InvoiceToolbar = Html.component({
  name: "PackedToolbar",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Toolbar(h, {
      props: { items: [{ value: "print" }, { value: "mail" }, { value: "void", disabled: true }] },
      view: (toolbar) =>
        toolbar
          .root(h.div.attr("aria-label", "Invoice"))
          .children(
            toolbar.button({ element: h.button, value: "print" }).children("Print"),
            toolbar.button({ element: h.button, value: "mail" }).children("Mail"),
            toolbar.separator(h.div),
            toolbar.button({ element: h.button, value: "void" }).children("Void")
          ),
    }),
});

/** The part after the other families. */
export const family: PageFamily = { order: 1000, view: (h) => InvoiceToolbar(h, {}) };
