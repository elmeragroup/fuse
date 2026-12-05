import type * as Html from "effect/ui/html/Html";
import type { AccordionItem as KitAccordionItem } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { AccordionItemParts } from "../../src/accordion";
import type { KitParts } from "./same-signature";

// The kit's panel takes any builder tagged `div`, such as a bare `View.ElementBuilder`, and returns
// it with its own chain type; so does Accordion's.
declare const bareDiv: View.ElementBuilder<"pressed", never, Html.EventsOf<"div">, HTMLDivElement, "div">;
declare const kitItem: KitParts<typeof KitAccordionItem>;
declare const item: AccordionItemParts<"pressed">;
kitItem.panel(bareDiv) satisfies typeof bareDiv | undefined;
item.panel(bareDiv) satisfies typeof bareDiv | undefined;
