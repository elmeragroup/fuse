import type * as Html from "effect/ui/html/Html";

import { Heading } from "../../src/heading";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part, so it takes the shape of the kit's Separator: the view
// helper, then options with the consumer's `element`, returning that element's builder. Oracle: the
// builder type of the part's tag.
export const returnsTheBuilder: Exactly<
  ReturnType<typeof Heading<"pressed">>,
  Html.Element<
    "pressed",
    never,
    Html.EventsOf<"h1" | "h2" | "h3" | "h4" | "h5" | "h6">,
    HTMLHeadingElement,
    "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
  >
> = true;

Heading(h, { level: 3 });

// @ts-expect-error -- the element is a heading tag's builder, not a `<div>`.
Heading(h, { element: h.div });
