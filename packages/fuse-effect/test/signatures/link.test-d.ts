import type * as Html from "effect/ui/html/Html";

import { Link } from "../../src/link";
import type { LinkOptions } from "../../src/link";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part. With no element it returns the `<a>` builder, the tag React
// Fuse renders, and with one it returns that element's own builder, so a `<button>` passed for an
// action in a sentence comes back a `<button>`. Oracle: the tag's builder type.
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "pressed",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

const plain = Link(h);
export const plainIsAnAnchor: Exactly<typeof plain, El<"a">> = true;
Link(h, { underline: "hover" }) satisfies El<"a">;

const routed = Link(h, { element: h.a.attr("data-router-link", "") });
export const routedIsAnAnchor: Exactly<typeof routed, El<"a">> = true;

const action = Link(h, { element: h.button, underline: "always" });
export const actionIsAButton: Exactly<typeof action, El<"button">> = true;
// The button's own events reach the result, so the consumer chains its click there.
action.on("click", () => "pressed" as const);

// An `element` that may be `undefined`, from a typed options value or a condition, returns the
// `<a>` builder or the element's.
declare const acts: boolean;
const buttonOptions: LinkOptions<typeof h.button> = { element: acts ? h.button : undefined };
const ofOptions = Link(h, buttonOptions);
export const ofOptionsIsEither: Exactly<typeof ofOptions, El<"a"> | El<"button">> = true;
Link(h, { element: acts ? h.button : undefined }) satisfies El<"a"> | El<"button">;
// @ts-expect-error -- the union is not the `<a>` builder alone.
Link(h, { element: acts ? h.button : undefined }) satisfies El<"a">;

// @ts-expect-error -- a link is an `<a>` or, for an action, a `<button>`.
Link(h, { element: h.span });
