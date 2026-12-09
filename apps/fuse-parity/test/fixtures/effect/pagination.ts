// The Pagination row. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Pagination } from "@elmeragroup/fuse-effect/pagination";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const PagesMessage = UiSchema.TaggedEnum({ Paged: { page: Schema.Finite } });

/** Previous, pages 1 to 3 on page 2, an ellipsis and Next, in en-US. */
const PaginationFixture = Html.component({
  name: "PaginationFixture",
  model: Schema.Struct({ page: Schema.Finite }),
  message: PagesMessage,
}).make({
  init: () => ({ page: 2 }),
  update: { Paged: ($, { page }) => $.evolve({ page }) },
  view: (h, model) =>
    Pagination(h, {
      props: { page: model.page },
      locale: "en-US",
      onPageChange: ({ page }) => PagesMessage.Paged({ page }),
      view: (pagination) =>
        pagination.root(h.nav).children(
          pagination.content(h.ul).children(
            pagination.item(h.li).children(pagination.previous({ element: h.a.attr("href", "#previous") })),
            [1, 2, 3].map((page) =>
              pagination
                .item(h.li.key(String(page)))
                .children(
                  pagination
                    .pageLink({ element: h.a.attr("href", `#page-${String(page)}`), page })
                    .children(String(page))
                )
            ),
            pagination.item(h.li).children(pagination.ellipsis(h.span)),
            pagination.item(h.li).children(pagination.next({ element: h.a.attr("href", "#next") }))
          )
        ),
    }),
});

/**
 * Mounts the Pagination row.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountPagination = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(PaginationFixture, {}, container, { key }), parent);
