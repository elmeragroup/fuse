import type * as View from "effect/ui/View";

import { itemRootClass, itemVariants } from "@elmeragroup/fuse-core/components/item/item-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./styled";

type ItemRecipe = NonNullable<Parameters<typeof itemVariants>[0]>;

/** An Item row's look: `default`, `outline` or `muted`. */
export type ItemVariant = NonNullable<ItemRecipe["variant"]>;

/** An Item row's size: `default`, `sm` or `xs`. */
export type ItemSize = NonNullable<ItemRecipe["size"]>;

/**
 * Draws an Item row's root on the consumer's builder, as React Fuse's `itemRootProps` does: the
 * `item` slot, `data-variant`, `data-size` and the row recipe, then `extra`, then the consumer's
 * class. `Item.Root` adds its group's classes as `extra`, and Alert draws an out-of-group row with
 * its own.
 *
 * @param element - The consumer's builder.
 * @param style - The row's `variant` and `size`, and the classes that follow the recipe's.
 * @returns The builder, styled.
 */
export const itemRoot = <B extends View.PartTarget<string>>(
  element: B,
  style: { readonly variant: ItemVariant; readonly size: ItemSize; readonly extra?: string | undefined }
): ReturnType<B["attr"]> =>
  styled(
    element,
    cn(itemVariants({ variant: style.variant, size: style.size }), itemRootClass, style.extra),
    {
      "data-slot": "item",
      "data-variant": style.variant,
      "data-size": style.size,
    }
  );
