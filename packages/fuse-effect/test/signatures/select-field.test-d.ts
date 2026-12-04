import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";

import { makeSelectField, SelectField } from "../../src/select-field";

declare const h: Html.H<"pressed">;

// The field takes the Select's schema factory, so `items`, `value` and `Picked` are typed by the
// schema, and it takes one value, as React Fuse's SelectField does.
const Size = Schema.Literals(["s", "m"]);
const SizeField = makeSelectField({ value: Size });
const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;
const events = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Picked: () => "pressed" as const,
  Settled: () => undefined,
};
SizeField(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: events,
  label: "Size",
  view: (select) => h.div.children(select.itemRow({ element: h.div, value: "m" })),
});
SizeField(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: events,
  // @ts-expect-error -- `itemRow` takes a value of the schema.
  view: (select) => h.div.children(select.itemRow({ element: h.div, value: "l" })),
});
SizeField(h, {
  // @ts-expect-error -- the field takes one value, so `multiple` is not a prop.
  props: { open: false, value: null, items: sizes, multiple: true },
  onEmit: events,
});
// Props built for the kit's Select, held in a variable, still cannot turn on `multiple`.
const kitProps = { open: false, value: "s" as const, items: sizes, multiple: true };
SizeField(h, {
  // @ts-expect-error -- the field takes one value, so `multiple` is not a prop.
  props: kitProps,
  onEmit: events,
});
// The trigger is the consumer's `h.button`, at React Fuse's sizes.
SelectField(h, {
  props: { open: false, value: null, items: [] },
  onEmit: events,
  trigger: h.button.attr("aria-label", "Size"),
  size: "sm",
});
SelectField(h, {
  props: { open: false, value: null, items: [] },
  onEmit: events,
  // @ts-expect-error -- the trigger is a `<button>`.
  trigger: h.div,
});
