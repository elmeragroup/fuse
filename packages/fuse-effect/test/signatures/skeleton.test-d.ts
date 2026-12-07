import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { expectTypeOf } from "vitest";

import { makeSkeletonReveal, Skeleton, SkeletonReveal } from "../../src/skeleton";

// The kit has no skeleton. Skeleton takes the consumer's `h.div` and returns it, as the kit's parts
// do, and SkeletonReveal's `onReveal` sends the consumer's own message. Oracle: the builder and the
// message each case passes in. The data reveal's `data`, `sample` and `render` take the data its
// schema describes.
declare const h: Html.H<"revealed">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "revealed",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

Skeleton(h, { element: h.div.class("h-4") }) satisfies El<"div">;
SkeletonReveal(h, { props: { loading: true }, onReveal: () => "revealed" as const, content: h.p });

// @ts-expect-error -- a skeleton is a `<div>`.
Skeleton(h, { element: h.span });
// @ts-expect-error -- the reveal sends the consumer's own message.
SkeletonReveal(h, { props: { loading: true }, onReveal: () => "other" as const, content: h.p });

const User = Schema.Struct({ name: Schema.String });
const UserReveal = makeSkeletonReveal({ data: User });
UserReveal(h, {
  props: { data: null, sample: { name: "Kari Nordmann" }, loading: true, reveal: "sequence" },
  render: (user) => {
    expectTypeOf(user).toEqualTypeOf<{ readonly name: string }>();
    return h.p.children(user.name);
  },
});
// @ts-expect-error -- the sample is not a User.
UserReveal(h, { props: { data: null, sample: { id: 1 } }, render: () => h.p });
// @ts-expect-error -- not a reveal mode.
UserReveal(h, { props: { data: null, reveal: "sweep" }, render: () => h.p });
