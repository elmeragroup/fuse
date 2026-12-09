import type * as Html from "effect/ui/html/Html";
import type { NavigationLinks as KitNavigationLinks, NavigationLinksProps } from "effect/ui/kit";

import type { PaginationOptions, PaginationParts } from "../../src/pagination";
import type { Exactly, KitParts } from "./same-signature";

// Pagination draws the kit's `NavigationLinks`: its root, list and item take the consumer's builder
// and return it with its own chain type, as the kit's do, and the direction is the kit's prop.
// Oracle: the kit's own part and prop types.
declare const h: Html.H<"paged">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "paged",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;
declare const kit: KitParts<typeof KitNavigationLinks>;
declare const parts: PaginationParts<"paged">;

kit.root(h.nav.class("x")) satisfies El<"nav">;
parts.root(h.nav.class("x")) satisfies El<"nav">;
kit.list(h.ul.class("x")) satisfies El<"ul">;
parts.content(h.ul.class("x")) satisfies El<"ul">;
kit.item(h.li.class("x")) satisfies El<"li">;
parts.item(h.li.class("x")) satisfies El<"li">;
kit.link({ element: h.a.class("x"), active: true }) satisfies El<"a">;
parts.pageLink({ element: h.a.class("x"), page: 1 }) satisfies El<"a">;

export const sameOrientation: Exactly<
  PaginationOptions<"paged", never>["props"]["orientation"],
  NavigationLinksProps["orientation"]
> = true;

// @ts-expect-error -- a page link is the consumer's `<a>`, as the kit's link is.
parts.pageLink({ element: h.button, page: 1 });
// @ts-expect-error -- the row is a `<ul>`, as the kit's list is.
parts.content(h.ol);
