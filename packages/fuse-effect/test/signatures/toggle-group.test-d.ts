import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { makeToggleGroup as makeKitToggleGroup } from "effect/ui/kit";

import { makeToggleGroup } from "../../src/toggle-group";
import type { ToggleGroupParts } from "../../src/toggle-group";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit's `makeToggleGroup` types `value`, `item`'s value and `Toggled` by its schema; so does
// Fuse's, for `item` and for `itemWith`.
const Align = Schema.Literals(["left", "right"]);
const KitAlignGroup = makeKitToggleGroup({ value: Align });
const AlignGroup = makeToggleGroup({ value: Align });
const items = [{ value: "left" }, { value: "right" }] as const;
const onEmit = {
  Toggled: ({ value }: { readonly value: ReadonlyArray<"left" | "right"> }) =>
    value.length === 0 ? undefined : ("pressed" as const),
};
KitAlignGroup(h, {
  props: { value: ["left"], items },
  onEmit,
  view: (group) => group.root(h.div).children(group.item({ element: h.button, value: "right" })),
});
AlignGroup(h, {
  props: { value: ["left"], items },
  onEmit,
  view: (group) =>
    group
      .root(h.div)
      .children(
        group.item({ element: h.button, value: "right" }),
        group.itemWith({ element: h.button, value: "left", size: "sm" })
      ),
});
AlignGroup(h, {
  // @ts-expect-error -- "center" is not an Align.
  props: { value: ["center"], items },
  onEmit,
  view: () => h.div,
});
AlignGroup(h, {
  props: { value: [], items },
  onEmit,
  // @ts-expect-error -- "center" is not an Align.
  view: (group) => group.root(h.div).children(group.itemWith({ element: h.button, value: "center" })),
});

// ToggleGroup keeps the kit's parts under their names and with their signatures, decorated in place,
// so a consumer composes them as the kit documents. Oracle: the kit's parts.
type Parts = [ToggleGroupParts<"pressed", "left" | "right">, KitParts<typeof KitAlignGroup>];
export const toggleGroupPartsKeepTheKitsSignatures: [
  Same<Parts[0], Parts[1], "root">,
  Same<Parts[0], Parts[1], "item">,
] = [true, true];
