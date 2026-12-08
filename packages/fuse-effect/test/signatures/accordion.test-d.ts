import type * as Html from "effect/ui/html/Html";
import type { AccordionItem as KitAccordionItem } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { AccordionItemParts } from "../../src/accordion";
import type { KitParts } from "./same-signature";

// The kit's panel takes any builder tagged `div`, such as a bare `View.ElementBuilder`, and returns
// it with its own chain type; so does Accordion's. Oracle: the kit's own signature.
declare const h: Html.H<"pressed">;
declare const bareDiv: View.ElementBuilder<"pressed", never, Html.EventsOf<"div">, HTMLDivElement, "div">;
declare const kitItem: KitParts<typeof KitAccordionItem>;
declare const item: AccordionItemParts;
kitItem.panel(bareDiv) satisfies typeof bareDiv | undefined;
item.panel(bareDiv) satisfies typeof bareDiv | undefined;
item.content(bareDiv) satisfies typeof bareDiv;

// The trigger takes the kit's one builder, and React Fuse's `indicator` after it. The indicator is
// decorative, so one that sends a message does not compile.
kitItem.trigger(h.button).children("Shipping");
item.trigger(h.button).children("Shipping");
item.trigger(h.button, { indicator: null });
item.trigger(h.button, { indicator: "+" });
// @ts-expect-error -- an indicator sends no message.
item.trigger(h.button, { indicator: h.span.on("click", "pressed") });
// @ts-expect-error -- the kit's trigger is a `<button>`, and so is Accordion's.
item.trigger(h.div);
