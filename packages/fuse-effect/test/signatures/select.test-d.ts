import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { makeSelect as makeKitSelect } from "effect/ui/kit";

import { makeSelect } from "../../src/select";
import type { SelectParts } from "../../src/select";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit's `makeSelect` types `value`, `item`'s value and `Picked` by its schema; so does Fuse's,
// for `item` and for `itemRow`.
const Size = Schema.Literals(["s", "m"]);
const KitSizeSelect = makeKitSelect({ value: Size });
const SizeSelect = makeSelect({ value: Size });
const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
] as const;
const sizeEvents = {
  RequestedOpen: () => "pressed" as const,
  RequestedClose: () => "pressed" as const,
  Picked: ({ value }: { readonly value: "s" | "m" | ReadonlyArray<"s" | "m"> | null }) =>
    value === null ? undefined : ("pressed" as const),
  Settled: () => undefined,
};
KitSizeSelect(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: sizeEvents,
  view: (select) => h.div.children(select.item({ element: h.div, value: "m" })),
});
SizeSelect(h, {
  props: { open: false, value: "s", items: sizes },
  onEmit: sizeEvents,
  view: (select) =>
    h.div.children(
      select.item({ element: h.div, value: "m" }),
      select.itemRow({ element: h.div, value: "s" })
    ),
});
KitSizeSelect(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { open: false, value: "xl", items: sizes },
  onEmit: sizeEvents,
  view: () => h.div,
});
SizeSelect(h, {
  // @ts-expect-error -- "xl" is not a Size.
  props: { open: false, value: "xl", items: sizes },
  onEmit: sizeEvents,
  view: () => h.div,
});
SizeSelect(h, {
  props: { open: false, items: sizes },
  onEmit: sizeEvents,
  // @ts-expect-error -- "xl" is not a Size.
  view: (select) => h.div.children(select.itemRow({ element: h.div, value: "xl" })),
});

// Select keeps the kit's skeleton parts under their names and with their signatures, decorated in
// place, so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [SelectParts<"pressed", "s" | "m">, KitParts<typeof KitSizeSelect>];
export const selectPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "backdrop">,
  Same<Parts[0], Parts[1], "positioner">,
  Same<Parts[0], Parts[1], "popup">,
  Same<Parts[0], Parts[1], "list">,
  Same<Parts[0], Parts[1], "arrow">,
  Same<Parts[0], Parts[1], "scrollUpArrow">,
  Same<Parts[0], Parts[1], "scrollDownArrow">,
  Same<Parts[0], Parts[1], "trigger">,
  Same<Parts[0], Parts[1], "icon">,
  Same<Parts[0], Parts[1], "item">,
  Same<Parts[0], Parts[1], "itemText">,
  Same<Parts[0], Parts[1], "itemIndicator">,
] = [true, true, true, true, true, true, true, true, true, true, true, true];
