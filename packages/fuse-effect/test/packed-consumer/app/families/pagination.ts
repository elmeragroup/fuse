import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Pagination } from "@elmeragroup/fuse-effect/pagination";

import type { PageFamily } from "../family";

const PagesMessage = UiSchema.TaggedEnum({ Paged: { page: Schema.Finite } });

/** Three page links between Previous and Next, whose page lives in the model. */
const Pages = Html.component({
  name: "PackedPagination",
  model: Schema.Struct({ page: Schema.Finite }),
  message: PagesMessage,
}).make({
  init: () => ({ page: 1 }),
  update: { Paged: ($, { page }) => $.evolve({ page }) },
  view: (h, model) =>
    Pagination(h, {
      props: { page: model.page },
      onPageChange: ({ page }) => PagesMessage.Paged({ page }),
      view: (pagination) =>
        pagination.root(h.nav).children(
          pagination.content(h.ul).children(
            pagination.item(h.li).children(pagination.previous({ element: h.a.attr("href", "#forrige") })),
            [1, 2, 3].map((page) =>
              pagination
                .item(h.li.key(String(page)))
                .children(
                  pagination
                    .pageLink({ element: h.a.attr("href", `#side-${String(page)}`), page })
                    .children(String(page))
                )
            ),
            pagination.item(h.li).children(pagination.next({ element: h.a.attr("href", "#neste") }))
          )
        ),
    }),
});

/** The Pagination, after the page's other parts. */
export const family: PageFamily = { order: 1000, view: (h) => Pages(h, {}) };
