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
    DescriptionList.Root(h).children(
      DescriptionList.Heading(h).children("Kvittering"),
      DescriptionList.Content(h, { layout: "inline" }).children(
        DescriptionList.Item(h, { element: h.div.key("sum") }).children(
          DescriptionList.Term(h).children("Sum"),
          DescriptionList.Details(h).children("412 kr")
        ),
        DescriptionList.Item(h, { element: h.div.key("mva") }).children(
          DescriptionList.Term(h).children("Mva"),
          DescriptionList.Details(h).children("103 kr")
        )
      )
    ),
});

/** The DescriptionList, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Receipt(h, {}) };
