import type * as Html from "effect/ui/html/Html";

import { Link } from "../../src/link";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part, so it takes the shape of the kit's Separator: the view
// helper, then options with the consumer's `element`, returning that element's builder. Oracle: the
// builder type of the part's tag.
export const returnsTheBuilder: Exactly<
  ReturnType<typeof Link<"pressed">>,
  Html.Element<"pressed", never, Html.EventsOf<"a">, HTMLAnchorElement, "a">
> = true;

Link(h);

// @ts-expect-error -- the element is the consumer's `<a>`, not a `<button>`.
Link(h, { element: h.button });
