import type { ComponentProps, ReactElement, ReactNode } from "react";

import type { VariantProps } from "tailwind-variants";

import {
  itemActionsClass,
  itemContentClass,
  itemDescriptionClass,
  itemHeaderClass,
} from "@elmeragroup/fuse-core/components/item/item-class";
import { itemFooterVariants } from "@elmeragroup/fuse-core/components/item/item-footer-variants";
import { itemMediaVariants } from "@elmeragroup/fuse-core/components/item/item-media-variants";
import { ITEM_TITLE_CLASSES } from "@elmeragroup/fuse-core/components/item/item-title-classes";
import type { itemVariants } from "@elmeragroup/fuse-core/components/item/item-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { itemRootProps } from "./item-root-props";

/**
 * The out-of-group `Item.Root` element. It has no hooks and no `render` prop, so Alert can
 * render it from a server component. The public `Item.Root` stays a client module, since it reads
 * group context and forwards `render` through `useRender`. Both take their
 * attributes and classes from `itemRootProps`.
 */
export function ItemRootElement({
  className,
  variant = "default",
  size = "default",
  ...props
}: ComponentProps<"div"> & VariantProps<typeof itemVariants>): ReactElement {
  return <div {...itemRootProps({ variant, size, className })} {...props} />;
}

/** Props for `Item.Media`. It takes a native `div`'s props and the media `variant`. */
type ItemMediaProps = ComponentProps<"div"> & {
  /**
   * The media's frame. `icon` sizes a bare glyph to 16px, and `image` frames a picture in a
   * rounded square sized by the row's `size`. Beside a description, `default` and `image` media
   * top-align with the content, and `icon` media centers its glyph on the title's first line.
   */
  variant?: VariantProps<typeof itemMediaVariants>["variant"];
  /**
   * Extra classes, merged after the media's own. A height or size class sets the box of `default`
   * and `icon` media. To resize `image` media, add a size class under the matching row size, such
   * as `group-data-[size=sm]/item:size-10`.
   */
  className?: ComponentProps<"div">["className"];
};

/** The row's leading media. */
export function ItemMedia({ className, variant = "default", ...props }: ItemMediaProps): ReactElement {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      className={cn(itemMediaVariants({ variant }), className)}
      {...props}
      data-skeleton-part={"item-media" satisfies SkeletonPart}
    />
  );
}

/**
 * The column of the title and the description. It takes the row's spare width. When its longest
 * word does not fit beside the media, the column moves below the media. A word wider than the row
 * breaks inside the column. Render it as a direct child of `Item.Root`, because the row caps only a
 * direct child at its width, and a long word behind a `display: contents` wrapper runs past the row.
 */
export function ItemContent({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="item-content" className={cn(itemContentClass, className)} {...props} />;
}

/**
 * The row's title, in the label type. A title of text alone lays out as a block and breaks a word
 * wider than its column, so draw a decoration that must sit beside its text, such as a status dot,
 * as an element child rather than a `::before`. In a title with an element child, such as a Badge
 * or a link, a word wider than the column runs past a narrow row.
 */
export function ItemTitle({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="item-title" className={cn(ITEM_TITLE_CLASSES, className)} {...props} />;
}

/** The row's description, clamped to two lines. */
export function ItemDescription({ className, ...props }: ComponentProps<"p">): ReactElement {
  return <p data-slot="item-description" className={cn(itemDescriptionClass, className)} {...props} />;
}

/** The row's trailing controls, centered on the row. */
export function ItemActions({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="item-actions" className={cn(itemActionsClass, className)} {...props} />;
}

/**
 * A full-width line above the row's media and content. A header of text alone breaks a word that
 * does not fit on a line, such as an email address. In a header with an element child, such a word
 * runs past a narrow row.
 */
export function ItemHeader({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="item-header" className={cn(itemHeaderClass, className)} {...props} />;
}

/** A full-width line below the row's media and content, which can collapse. */
export function ItemFooter({
  children,
  className,
  mode = "default",
  inert,
  ...props
}: ComponentProps<"div"> & {
  /**
   * The footer's display mode. `hidden` collapses its row to zero height, clips it and makes it
   * inert. Switching between `hidden` and `visible` animates the height with a fade and a short
   * slide, so content below moves instead of jumping. Switching to `default` snaps.
   */
  mode?: VariantProps<typeof itemFooterVariants>["mode"];
  /**
   * The footer's content, wrapped in an inner `item-footer-content` element. A `hidden` or
   * `visible` footer clips content that reaches more than 0.25rem past that element's box.
   * That includes absolutely positioned content with no positioned ancestor inside the footer,
   * which positions against the inner element. Keep 0.25rem of inset on a zero-inset item flush
   * against a scroll container's edge, or that room scrolls. A `default` footer never clips.
   */
  children?: ReactNode;
}): ReactElement {
  const { root, content } = itemFooterVariants({ mode });
  // `data-item-footer` carries the mode for SelectionItem's band and label classes, which read it
  // in place of `data-slot` and `data-mode`. The footer writes it after the consumer's props, so
  // a consumer value cannot replace it.
  return (
    <div
      data-slot="item-footer"
      data-mode={mode}
      className={cn(root(), className)}
      {...props}
      data-item-footer={mode}
      inert={mode === "hidden" || Boolean(inert)}>
      <div data-slot="item-footer-content" className={content()}>
        {children}
      </div>
    </div>
  );
}

ItemMedia.displayName = "Item.Media";
ItemContent.displayName = "Item.Content";
ItemActions.displayName = "Item.Actions";
ItemTitle.displayName = "Item.Title";
ItemDescription.displayName = "Item.Description";
ItemHeader.displayName = "Item.Header";
ItemFooter.displayName = "Item.Footer";
