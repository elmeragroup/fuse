/**
 * The class strings of Item's parts without an axis: `Item.Content`, `Item.Description`,
 * `Item.Actions` and `Item.Header`. They are package-private and not on the `@elmeragroup/fuse/item`
 * facade.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { ITEM_DESCRIPTION_CLASSES } from "./item-description-classes";

/**
 * `Item.Content`: the column of the title and the description. It grows to the row's spare width,
 * and beside a description it aligns its top edge with the media. A second content column after it
 * keeps its own width. The row caps each direct `Item.Content` at the row's width; see
 * `itemVariants`.
 */
export const itemContentClass = cn(
  "flex flex-1 flex-col gap-1 group-data-[size=xs]/item:gap-0 item-described:self-start [&+[data-slot=item-content]]:flex-none"
);

/** `Item.Description`: the shared description face, clamped to two lines. */
export const itemDescriptionClass = cn(ITEM_DESCRIPTION_CLASSES, "line-clamp-2");

/** `Item.Actions`: the row's trailing controls, centered on the row. */
export const itemActionsClass = cn("flex items-center gap-2");

/**
 * `Item.Header`: a full-width line above the row's media and content. A header of text alone lays
 * out as a block, at most the row's width, so the `wrap-break-word` it inherits from the row root,
 * `itemRootClass`, breaks a word wider than the row, such as an email address. Its min-content
 * width stays its longest word, so a grid track sizes the row as before. A header with an element
 * child lays out as a flex row, as before. Its text beside the child is an anonymous flex item
 * that no class reaches, so a word wider than the row runs past it there. The `flex`, the `block`
 * and the cap sit in `:where()`, so a consumer's display or `max-w-*` class wins.
 */
export const itemHeaderClass = cn(
  "basis-full items-center justify-between gap-2 [:where(&:has(>*))]:flex [:where(&:not(:has(>*)))]:block [:where(&:not(:has(>*)))]:max-w-full"
);
