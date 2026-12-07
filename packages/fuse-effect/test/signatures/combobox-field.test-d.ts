import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";

import { ComboboxField, makeComboboxField } from "../../src/combobox-field";

declare const h: Html.H<"pressed">;

// The field takes the Combobox's schema factory, so `items`, `value` and `Picked` are typed by the
// schema, and it takes one selection, as React Fuse's ComboboxField does.
const Size = Schema.Literals(["s", "m"]);
const SizeField = makeComboboxField({ value: Size });
const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;
const events = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Picked: () => "pressed" as const,
  RequestedInputValue: () => "pressed" as const,
  Highlighted: () => undefined,
  Settled: () => undefined,
};
SizeField(h, {
  props: { open: false, value: "s", inputValue: "Small", items: sizes },
  onEmit: events,
  label: "Size",
  view: (combobox) => h.div.children(combobox.itemRow({ element: h.div, value: "m" })),
});
SizeField(h, {
  props: { open: false, value: "s", inputValue: "Small", items: sizes },
  onEmit: events,
  // @ts-expect-error -- `itemRow` takes a value of the schema.
  view: (combobox) => h.div.children(combobox.itemRow({ element: h.div, value: "l" })),
});
SizeField(h, {
  // @ts-expect-error -- the field takes one selection, so `multiple` is not a prop.
  props: { open: false, value: null, inputValue: "", items: sizes, multiple: true },
  onEmit: events,
});
SizeField(h, {
  // @ts-expect-error -- the field always draws its popup, so `inline` is not a prop.
  props: { open: false, value: null, inputValue: "", items: sizes, inline: true },
  onEmit: events,
});
// The input is the consumer's `h.input`, and the field box takes React Fuse's sizes.
ComboboxField(h, {
  props: { open: false, value: null, inputValue: "", items: [] },
  onEmit: events,
  input: h.input.attrs({ "aria-label": "Size", placeholder: "Pick a size" }),
  size: "sm",
  showTrigger: false,
  showClear: true,
});
ComboboxField(h, {
  props: { open: false, value: null, inputValue: "", items: [] },
  onEmit: events,
  // @ts-expect-error -- the input is an `<input>`.
  input: h.div,
});
// One value, never an array, and the modes stay closed for props typed elsewhere.
SizeField(h, {
  // @ts-expect-error -- the field holds one value.
  props: { open: false, value: ["s"], inputValue: "", items: sizes },
  onEmit: events,
});
declare const kitProps: {
  open: false;
  value: null;
  inputValue: "";
  items: typeof sizes;
  inputInPopup: boolean;
};
SizeField(h, {
  // @ts-expect-error -- props built for the kit may carry `inputInPopup`.
  props: kitProps,
  onEmit: events,
});
