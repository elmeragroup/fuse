import type * as Html from "effect/ui/html/Html";

import type { BreadcrumbParts } from "../../src/breadcrumb";

// The kit has no breadcrumb. Each part takes the consumer's builder for its tag and returns it with
// its own chain type, as the kit's parts do. Oracle: the builder each case passes in.
declare const h: Html.H<"followed">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "followed",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;
declare const parts: BreadcrumbParts<"followed">;

parts.list(h.ol.class("x")) satisfies El<"ol">;
parts.link(h.a.class("x")) satisfies El<"a">;
parts.page(h.span.class("x")) satisfies El<"span">;
parts.separator(h.li.class("x")) satisfies El<"li">;

// @ts-expect-error -- the trail is an ordered list.
parts.list(h.ul);
// @ts-expect-error -- the current page is no link element.
parts.page(h.a);
