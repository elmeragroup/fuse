import type * as Html from "effect/ui/html/Html";
import { Field as KitField, Fieldset as KitFieldset } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { Field, FieldContent, FieldGroup, FieldSet } from "../../src/field";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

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

// The kit's legend takes any element; so do Field's and FieldSet's.
KitField(h, { view: (field) => field.root(h.div).children(field.legend(h.el("x-legend"))) });
Field(h, { legend: "label", view: (field) => field.root(h.div).children(field.legend(h.el("x-legend"))) });
KitFieldset(h, { view: (set) => set.root(h.fieldset).children(set.legend(h.span)) });
FieldSet(h, { view: (set) => set.root(h.fieldset).children(set.legend(h.span)) });

// The kit's fieldset root takes only a fieldset; so does FieldSet's.
KitFieldset(h, {
  view: (set) => {
    // @ts-expect-error -- the root is a `<fieldset>`.
    set.root(h.div);
    return h.div;
  },
});
FieldSet(h, {
  view: (set) => {
    // @ts-expect-error -- the root is a `<fieldset>`.
    set.root(h.div);
    return h.div;
  },
});

// FieldGroup returns the builder it was given.
FieldGroup(h.section).children(Field(h, { orientation: "responsive", view: (field) => field.root(h.div) }));

// FieldContent returns the builder it was given, whatever its tag, so a field's label and
// description chain on it as on that builder.
export const contentKeepsBuilder: Exactly<
  ReturnType<typeof FieldContent<typeof h.section>>,
  ReturnType<typeof h.section.attr>
> = true;
Field(h, {
  orientation: "horizontal",
  props: { described: true },
  view: (field) =>
    field
      .root(h.div)
      .children(FieldContent(h.section).children(field.label(h.label), field.description(h.p))),
});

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
