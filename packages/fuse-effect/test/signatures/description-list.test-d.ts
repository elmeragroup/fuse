import type * as Html from "effect/ui/html/Html";

import { DescriptionList } from "../../src/description-list";

// The kit has no description list. Each part takes the consumer's `h` and an optional `element` of
// its tag, and returns that builder with its own chain type, as the kit's parts do. The heading
// takes any heading level and draws on `h.h2` when left out. Oracle: the builder each case passes
// in, or the tag's builder.
declare const h: Html.H<"read">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "read",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

DescriptionList.Heading(h) satisfies El<"h2">;
DescriptionList.Heading(h, { element: h.h3.class("x") }) satisfies El<"h3">;
DescriptionList.Content(h, {
  element: h.dl.class("x"),
  layout: "inline",
  dividers: false,
}) satisfies El<"dl">;
DescriptionList.Term(h, { element: h.dt.class("x") }) satisfies El<"dt">;

declare const wide: boolean;
DescriptionList.Heading(h, { element: wide ? h.h3 : undefined }) satisfies El<"h2"> | El<"h3">;

// @ts-expect-error -- the heading is a heading element.
DescriptionList.Heading(h, { element: h.div });
// @ts-expect-error -- a list has two layouts.
DescriptionList.Content(h, { layout: "grid" });
