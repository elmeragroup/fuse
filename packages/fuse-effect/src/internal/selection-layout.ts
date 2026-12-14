import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { itemGroupVariants } from "@elmeragroup/fuse-core/components/item/item-group-variants";
import { selectionListClass } from "@elmeragroup/fuse-core/components/selection-item/selection-item-classes";
import { selectionGroupOrientationVariants } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import type { SelectionItemGroupOrientation } from "@elmeragroup/fuse-core/components/selection-item/selection-item-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./styled";

/**
 * What a selection row sits in, as React Fuse's `SelectionItemGroupContext` holds it: the enclosing
 * group's `orientation`, and `list`, which is `true` for the `role="list"` of a CheckboxItemGroup or
 * a RadioItemGroup and `false` for the plain group.
 */
export const SelectionLayout = Schema.Struct({
  orientation: Schema.Literals(["vertical", "horizontal"]),
  list: Schema.Boolean,
});

/** The layout a selection group shares with the rows below it. */
export type SelectionLayout = typeof SelectionLayout.Type;

/**
 * Shares a selection group's layout with the rows below it at any depth. CheckboxGroup and
 * RadioGroup draw it around their view with `list: false`, and CheckboxItemGroup and RadioItemGroup
 * with `list: true`.
 */
export const SelectionGroupLayout = Html.component({
  name: "FuseSelectionGroupLayout",
  props: SelectionLayout,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props }) => props,
    schema: SelectionLayout,
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
});

/** Reads the nearest selection group's layout, `undefined` outside any group. */
export const SelectionLayoutReader = Html.component({
  name: "FuseSelectionLayoutReader",
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: { layout: { provider: SelectionGroupLayout, optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ layout: p.reads.layout }),
});

/**
 * The `list` part of CheckboxItemGroup and RadioItemGroup: the `role="list"` their rows are items
 * of, drawn as React Fuse's private `SelectionItemGroup`. A vertical list is one connected card,
 * and a horizontal list wraps its rows `--surface-gap-lg` apart.
 *
 * @param orientation - The group's orientation.
 * @returns The part, which takes the consumer's builder, such as `h.div`.
 */
export const selectionListPart = (orientation: SelectionItemGroupOrientation) => {
  const listClass = cn(
    itemGroupVariants().root({ variant: "default" }),
    cn(selectionListClass, selectionGroupOrientationVariants({ orientation }).list())
  );
  return <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
    styled(element, listClass, {
      role: "list",
      "data-slot": "item-group",
      "data-variant": "default",
      "data-direction": orientation,
    });
};
