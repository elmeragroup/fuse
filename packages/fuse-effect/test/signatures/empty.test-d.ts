import type * as Html from "effect/ui/html/Html";

import { Empty } from "../../src/empty";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no module for this part, so it takes the shape of the kit's Separator: the view
// helper, then options with the consumer's `element`, returning that element's builder. Oracle: the
// builder type of the part's tag.
export const returnsTheBuilder: Exactly<
  ReturnType<typeof Empty.Description<"pressed">>,
  Html.Element<"pressed", never, Html.EventsOf<"p">, HTMLParagraphElement, "p">
> = true;

Empty.Description(h);

// @ts-expect-error -- the element is the title's `<div>`, not a `<p>`.
Empty.Title(h, { element: h.p });
