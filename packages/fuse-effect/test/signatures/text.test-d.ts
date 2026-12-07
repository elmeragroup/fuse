import type * as Html from "effect/ui/html/Html";

import { Text } from "../../src/text";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no Text. With no element it returns `h.p`'s builder, and with one it returns that
// element's own builder, as React Fuse's `elementType` picks the tag. Oracle: the tag's builder type.
const paragraph = Text(h);
const inline = Text(h, { element: h.span });

export const paragraphBuilder: Exactly<
  typeof paragraph,
  Html.Element<"pressed", never, Html.EventsOf<"p">, HTMLParagraphElement, "p">
> = true;
export const elementBuilder: Exactly<typeof inline, ReturnType<typeof h.span.attr>> = true;

// @ts-expect-error -- `leading` takes the recipe's values only.
Text(h, { leading: "huge" });
