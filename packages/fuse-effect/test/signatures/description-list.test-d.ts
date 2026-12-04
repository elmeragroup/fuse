import type * as Html from "effect/ui/html/Html";

import type { DescriptionListParts } from "../../src/description-list";

// The kit has no description list. Each part takes the consumer's builder for its tag and returns
// it with its own chain type, as the kit's parts do, and the heading takes any heading level.
// Oracle: the builder each case passes in.
declare const h: Html.H<"read">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "read",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;
declare const parts: DescriptionListParts<"read">;

parts.heading(h.h3.class("x")) satisfies El<"h3">;
parts.content(h.dl.class("x"), { layout: "inline", dividers: false }) satisfies El<"dl">;
parts.term(h.dt.class("x")) satisfies El<"dt">;

// @ts-expect-error -- the heading is a heading element.
parts.heading(h.div);
// @ts-expect-error -- a list has two layouts.
parts.content(h.dl, { layout: "grid" });
