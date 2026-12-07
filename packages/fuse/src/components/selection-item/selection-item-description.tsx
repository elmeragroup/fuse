import type { ComponentProps, ReactElement } from "react";

import { ITEM_DESCRIPTION_CLASSES } from "@elmeragroup/fuse-core/components/item/item-description-classes";
import { selectionDescriptionClass } from "@elmeragroup/fuse-core/components/selection-item/selection-item-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

/**
 * The option's supporting text. It sits inside the row's label, so it is part of the
 * control's accessible name and shows every line. Unlike `Item.Description`, it carries no
 * two-line clamp, which would cut what a screen reader still reads out. Its own
 * `selection-item-description` slot marks it as label text.
 * It takes the label text size, `--label-text`, with `leading-normal` as the
 * size's `/normal` modifier, because tailwind-merge drops a line height that comes before a font size,
 * and the formatter sorts the classes inside a string.
 * It has no directive, so a server component renders it, as it did `Item.Description`.
 */
export function SelectionItemDescription({ className, ...props }: ComponentProps<"p">): ReactElement {
  return (
    <p
      data-slot="selection-item-description"
      className={cn(ITEM_DESCRIPTION_CLASSES, selectionDescriptionClass, className)}
      {...props}
    />
  );
}

SelectionItemDescription.displayName = "SelectionItem.Description";
