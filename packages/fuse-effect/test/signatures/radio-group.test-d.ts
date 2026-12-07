import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { makeRadioGroup as makeKitRadioGroup } from "effect/ui/kit";

import { makeRadioGroup, makeRadioItemGroup } from "../../src/radio-group";
import type { RadioGroupParts, RadioItemGroupParts } from "../../src/radio-group";
import { SelectionItem } from "../../src/selection-item";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"picked">;

// The kit's `makeRadioGroup` types `value`, `radio`'s and `indicator`'s value and `Picked` by its
// schema; so does Fuse's, for `radioWithDot`, `radioRow` and `iconButton` too.
const Size = Schema.Literals(["s", "m"]);
const KitSizeGroup = makeKitRadioGroup({ value: Size });
const SizeGroup = makeRadioGroup({ value: Size });
const sizes = [{ value: "s" }, { value: "m" }] as const;
const picked = {
  Picked: ({ value }: { readonly value: "s" | "m" }) => (value === "s" ? "picked" : undefined),
};
KitSizeGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  view: (group) => group.root(h.div).children(group.radio({ element: h.button, value: "m" })),
});
SizeGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  view: (group) =>
    group
      .root(h.div)
      .children(
        group.radio({ element: h.button, value: "m" }),
        group.radioWithDot({ element: h.button, value: "s" }),
        group.radioRow({ element: h.div, value: "s" }, "Small"),
        group.iconButton({ element: h.button, value: "m", size: "icon-lg" })
      ),
});
KitSizeGroup(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { value: "xl", items: sizes },
  onEmit: picked,
  view: (group) => group.root(h.div),
});
SizeGroup(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { value: "xl", items: sizes },
  onEmit: picked,
  view: (group) => group.root(h.div),
});
SizeGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  // @ts-expect-error -- "xl" is not a Size.
  view: (group) => group.root(h.div).children(group.radioRow({ element: h.div, value: "xl" })),
});

// The item group types `radioItem`'s value by its schema, and its `list` takes any element and
// returns it.
const SizeItemGroup = makeRadioItemGroup({ value: Size });
SizeItemGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  view: (group) =>
    group.root(h.div).children(
      group.list(h.el("x-list")).children(
        group.radioItem({
          value: "m",
          children: SelectionItem.Title(h.div).children("Medium"),
          subSections: [SelectionItem.SubSection(h, { mode: "hidden", children: "More" })],
        })
      )
    ),
});
SizeItemGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  // @ts-expect-error -- "xl" is not a Size.
  view: (group) => group.root(h.div).children(group.radioItem({ value: "xl", children: "XL" })),
});
SizeGroup(h, {
  props: { value: "s", items: sizes },
  onEmit: picked,
  // @ts-expect-error -- a row's control is a native button.
  view: (group) => group.root(h.div).children(group.radioItem({ value: "s", control: h.div, children: "S" })),
});

// RadioGroup keeps the kit's parts under their names and with their signatures, decorated in place,
// so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [RadioGroupParts<"picked", "s" | "m">, KitParts<typeof KitSizeGroup>];
export const radioGroupPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "root">,
  Same<Parts[0], Parts[1], "radio">,
  Same<Parts[0], Parts[1], "indicator">,
  Same<Parts[0], Parts[1], "value">,
  Same<Parts[0], Parts[1], "invalid">,
] = [true, true, true, true, true];

// RadioItemGroup keeps them too. Oracle: the kit's parts.
type ItemParts = [RadioItemGroupParts<"picked", "s" | "m">, KitParts<typeof KitSizeGroup>];
export const radioItemGroupPartsKeepTheKitsSignatures: [
  Same<ItemParts[0], ItemParts[1], "root">,
  Same<ItemParts[0], ItemParts[1], "radio">,
  Same<ItemParts[0], ItemParts[1], "indicator">,
] = [true, true, true];
