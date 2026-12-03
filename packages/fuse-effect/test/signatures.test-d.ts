// Type cases for the wrappers' signatures, which `type-check` compiles: they mirror the kit's, so a
// call the kit accepts compiles here too. Oracle: the kit's own signatures.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { AccordionItem as KitAccordionItem } from "effect/ui/kit";
import { Button as KitButton, Field as KitField } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import type { AccordionItemParts } from "../src/accordion";
import { Button } from "../src/button";
import { Field } from "../src/field";

declare const h: Html.H<"pressed">;

// The kit's options default to `{}`, and so do Button's.
KitButton(h);
Button(h);

// The kit's `root`, `description` and `error` take any element; so do Field's.
KitField(h, {
  view: (field) => field.root(h.fieldset).children(field.description(h.div), field.error(h.p)),
});
Field(h, {
  view: (field) => field.root(h.fieldset).children(field.description(h.div), field.error(h.p)),
});

// A custom element and a void element fit the kit's parts declared without a tag; so they do Field's.
KitField(h, {
  view: (field) =>
    h.div.children(field.root(h.el("x-field")), field.description(h.img), field.error(h.el("x-error"))),
});
Field(h, {
  view: (field) =>
    h.div.children(field.root(h.el("x-field")), field.description(h.img), field.error(h.el("x-error"))),
});

// The part returns the builder it was given, so its chain stays the element's own.
Field(h, {
  view: (field) => field.root(h.el("x-field")).children(field.description(h.p).children("Help")),
});

Field(h, {
  // @ts-expect-error -- `responsive` needs React Fuse's Field.Group container, which has no part here yet.
  orientation: "responsive",
  view: (field) => field.root(h.div),
});

// The kit's panel takes any builder tagged `div`, such as a bare `View.ElementBuilder`, and returns
// it with its own chain type; so does Accordion's.
declare const bareDiv: View.ElementBuilder<"pressed", never, Html.EventsOf<"div">, HTMLDivElement, "div">;
declare const kitItem: Component.Headless.Parts<typeof KitAccordionItem>;
declare const item: AccordionItemParts<"pressed">;
kitItem.panel(bareDiv) satisfies typeof bareDiv | undefined;
item.panel(bareDiv) satisfies typeof bareDiv | undefined;

// The kit's label takes any builder tagged `label`; so does Field's.
declare const bareLabel: View.ElementBuilder<
  "pressed",
  never,
  Html.EventsOf<"label">,
  HTMLLabelElement,
  "label"
>;
KitField(h, { view: (field) => field.root(h.div).children(field.label(bareLabel)) });
Field(h, { view: (field) => field.root(h.div).children(field.label(bareLabel)) });
