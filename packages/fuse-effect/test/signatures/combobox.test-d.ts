import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { makeCombobox as makeKitCombobox } from "effect/ui/kit";

import { makeCombobox } from "../../src/combobox";
import type { ComboboxParts } from "../../src/combobox";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit's `makeCombobox` types `value`, `item`'s and `chip`'s value and `Picked` by its schema;
// so does Fuse's, for those parts and for `itemRow` and `chipRow`.
const Size = Schema.Literals(["s", "m"]);
const KitSizeCombobox = makeKitCombobox({ value: Size });
const SizeCombobox = makeCombobox({ value: Size });
const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;
const sizeEvents = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Picked: ({ value }: { readonly value: "s" | "m" | ReadonlyArray<"s" | "m"> | null }) =>
    value === null ? undefined : ("pressed" as const),
  RequestedInputValue: () => "pressed" as const,
  Highlighted: () => undefined,
  Settled: () => undefined,
};
KitSizeCombobox(h, {
  props: { open: false, value: "s", inputValue: "", items: sizes },
  onEmit: sizeEvents,
  view: (combobox) => h.div.children(combobox.item({ element: h.div, value: "m" })),
});
SizeCombobox(h, {
  props: { open: false, value: "s", inputValue: "", items: sizes },
  onEmit: sizeEvents,
  view: (combobox) =>
    h.div.children(
      combobox.item({ element: h.div, value: "m" }),
      combobox.itemRow({ element: h.div, value: "s" }),
      combobox.chipRow({ element: h.div, value: "m" })
    ),
});
SizeCombobox(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { open: false, value: "xl", inputValue: "", items: sizes },
  onEmit: sizeEvents,
  view: () => h.div,
});
SizeCombobox(h, {
  props: { open: false, inputValue: "", items: sizes },
  onEmit: sizeEvents,
  // @ts-expect-error -- "xl" is not a Size.
  view: (combobox) => h.div.children(combobox.itemRow({ element: h.div, value: "xl" })),
});
SizeCombobox(h, {
  props: { open: false, inputValue: "", items: sizes },
  onEmit: sizeEvents,
  // @ts-expect-error -- "xl" is not a Size.
  view: (combobox) => h.div.children(combobox.chipRow({ element: h.div, value: "xl" })),
});

// Combobox keeps every kit part under its name and with its signature, decorated in place, so a
// consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [ComboboxParts<"pressed", "s" | "m">, KitParts<typeof KitSizeCombobox>];
export const comboboxPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "inputGroup">,
  Same<Parts[0], Parts[1], "input">,
  Same<Parts[0], Parts[1], "trigger">,
  Same<Parts[0], Parts[1], "icon">,
  Same<Parts[0], Parts[1], "clear">,
  Same<Parts[0], Parts[1], "chips">,
  Same<Parts[0], Parts[1], "chip">,
  Same<Parts[0], Parts[1], "chipRemove">,
  Same<Parts[0], Parts[1], "value">,
  Same<Parts[0], Parts[1], "backdrop">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "list">,
  Same<Parts[0], Parts[1], "item">,
  Same<Parts[0], Parts[1], "itemIndicator">,
  Same<Parts[0], Parts[1], "group">,
  Same<Parts[0], Parts[1], "groupLabel">,
  Same<Parts[0], Parts[1], "separator">,
  Same<Parts[0], Parts[1], "empty">,
] = [
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
];
