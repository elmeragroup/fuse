import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { DescriptionList } from "@elmeragroup/fuse-effect/description-list";

import type { PageFamily } from "../family";

/** An inline list of two receipt rows under a heading. */
const Receipt = Html.component({
  name: "PackedDescriptionList",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    DescriptionList(h, {
      view: (list) =>
        list
          .root(h.div)
          .children(
            list.heading(h.h2).children("Kvittering"),
            list
              .content(h.dl, { layout: "inline" })
              .children(
                list
                  .item(h.div.key("sum"))
                  .children(list.term(h.dt).children("Sum"), list.details(h.dd).children("412 kr")),
                list
                  .item(h.div.key("mva"))
                  .children(list.term(h.dt).children("Mva"), list.details(h.dd).children("103 kr"))
              )
          ),
    }),
});

/** The DescriptionList, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Receipt(h, {}) };
