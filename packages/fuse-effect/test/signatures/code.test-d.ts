import type * as Html from "effect/ui/html/Html";

import { Code } from "../../src/code";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part, so it takes the shape of the kit's Separator: the view
// helper, then options with the consumer's `element`, returning that element's builder. Oracle: the
// builder type of the part's tag.
export const returnsTheBuilder: Exactly<
  ReturnType<typeof Code<"pressed">>,
  Html.Element<"pressed", never, Html.EventsOf<"pre">, HTMLPreElement, "pre">
> = true;

Code(h, { code: "" });

// @ts-expect-error -- the element is the consumer's `<pre>`, not a `<div>`.
Code(h, { code: "", element: h.div });
