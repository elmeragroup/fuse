import type * as Html from "effect/ui/html/Html";

import { Span } from "../../src/span";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part, so it takes the shape of the kit's Separator: the view
// helper, then options with the consumer's `element`, returning that element's builder. Oracle: the
// builder type of the part's tag.
export const returnsTheBuilder: Exactly<
  ReturnType<typeof Span<"pressed">>,
  Html.Element<"pressed", never, Html.EventsOf<"span">, HTMLSpanElement, "span">
> = true;

Span(h);

// @ts-expect-error -- the element is the consumer's `<span>`, not a `<div>`.
Span(h, { element: h.div });
