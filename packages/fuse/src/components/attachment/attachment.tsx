"use client";

import { createContext, useContext } from "react";
import type { ComponentProps, ReactElement } from "react";

import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import type { VariantProps } from "tailwind-variants";

import { attachmentVariants } from "@elmeragroup/fuse-core/components/attachment/attachment-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

import { definedProps } from "../../internal/defined-props";
import { FocusIndicator, ScrollAreaBar, ViewportElement } from "../scroll-area/scroll-area";

const styles = attachmentVariants();

/** Whether a part sits inside `Attachment.Group`, whose list owns its roots as list items. */
const AttachmentGroupContext = createContext(false);

/** The layout of an attachment: a row beside its media, or a tile under it. */
export type AttachmentOrientation = NonNullable<VariantProps<typeof attachmentVariants>["orientation"]>;

/** The enclosing root's orientation. Outside a root an action takes the row's look. */
const AttachmentOrientationContext = createContext<AttachmentOrientation>("horizontal");

/**
 * The orientation of the `Attachment.Root` around the caller, `horizontal` outside one.
 *
 * @returns The enclosing root's orientation.
 */
export function useAttachmentOrientation(): AttachmentOrientation {
  return useContext(AttachmentOrientationContext);
}

/** The upload lifecycle an attachment shows. */
export type AttachmentState = "idle" | "uploading" | "processing" | "error" | "done";

type AttachmentRootVariantProps = Pick<VariantProps<typeof attachmentVariants>, "size" | "orientation">;

/** Props for `Attachment.Root`, a native `div`'s props plus the lifecycle and layout props. */
export type AttachmentRootProps = ComponentProps<"div"> &
  AttachmentRootVariantProps & {
    /**
     * The upload lifecycle, written to `data-state`. The app picks and uploads the files, and
     * sets `state` as the upload moves on. It only styles: `idle` dashes the border, `uploading`
     * and `processing` sweep a highlight across the title and dim image media, and `error` tints
     * the border, the media and the description with the error role. Under reduced motion, the
     * title stays still. The error state is a color, so say the state, and the reason an upload
     * failed, in words in `Attachment.Description`.
     */
    state?: AttachmentState;
    /** The padding, the media and the text size. */
    size?: AttachmentRootVariantProps["size"];
    /**
     * The layout, written to `data-orientation`. `horizontal` lays the media beside the content.
     * `vertical` stacks a tile with the media on top, and its actions float in the media's top end
     * corner on a `secondary` fill, so they stay visible on any photo.
     */
    orientation?: AttachmentRootVariantProps["orientation"];
    /**
     * The parts of one file: `Attachment.Media` with an icon or a picture, `Attachment.Content`
     * with the `Attachment.Title` and `Attachment.Description`, and `Attachment.Actions` with one
     * `Attachment.Action` per action. An `Attachment.Trigger` goes before `Attachment.Actions`.
     */
    children?: ComponentProps<"div">["children"];
  };

/**
 * One file or image. Inside `Attachment.Group` it is a list item. It publishes `--inner-corner`,
 * its corner less its border and padding, for parts that round with `rounded-inner`. A root
 * holding an `Attachment.Trigger` takes a hover fill.
 */
export function AttachmentRoot({
  className,
  state = "done",
  size = "default",
  orientation = "horizontal",
  ...props
}: AttachmentRootProps): ReactElement {
  const inGroup = useContext(AttachmentGroupContext);
  return (
    <AttachmentOrientationContext.Provider value={orientation}>
      <div
        data-slot="attachment"
        data-state={state}
        data-size={size}
        data-orientation={orientation}
        {...definedProps({ role: inGroup ? "listitem" : undefined })}
        className={cn(attachmentVariants({ size, orientation }).root(), className)}
        {...props}
      />
    </AttachmentOrientationContext.Provider>
  );
}

type ScrollAreaRootProps = ComponentProps<typeof ScrollAreaPrimitive.Root>;

/** Props for `Attachment.Group`, Base UI ScrollArea Root's props. Its accessible name goes on the list. */
export type AttachmentGroupProps = Omit<
  ScrollAreaRootProps,
  "aria-label" | "aria-labelledby" | "children"
> & {
  /** The list's name. Give the group an `aria-label` or an `aria-labelledby`. */
  "aria-label"?: ScrollAreaRootProps["aria-label"];
  /** The ids of the elements that name the list, in place of `aria-label`. */
  "aria-labelledby"?: ScrollAreaRootProps["aria-labelledby"];
  /**
   * The `Attachment.Root`s, each one an item of the list. They sit in one row that scrolls
   * sideways and snaps to each attachment, and an edge fades while more attachments lie past it,
   * on the side right-to-left text starts from too. The group measures those edges from the
   * nearest `DirectionProvider`, so in a right-to-left app, wrap the app in the one from
   * `@elmeragroup/fuse/theme` with `direction="rtl"`, as well as setting `dir="rtl"` on `<html>`.
   */
  children?: ScrollAreaRootProps["children"];
};

/**
 * A horizontally scrolling list of attachments. The scrollbar shows on hover, and the scrolling
 * viewport takes keyboard focus while it overflows.
 */
export function AttachmentGroup({
  className,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: AttachmentGroupProps): ReactElement {
  return (
    <AttachmentGroupContext.Provider value>
      <ScrollAreaPrimitive.Root
        data-slot="attachment-group"
        className={mergeClassName(className, styles.group())}
        {...props}>
        <ViewportElement data-slot="attachment-group-viewport" className={styles.groupViewport()}>
          <ScrollAreaPrimitive.Content
            data-slot="attachment-group-list"
            role="list"
            {...definedProps({ "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy })}
            className={styles.groupList()}>
            {children}
          </ScrollAreaPrimitive.Content>
        </ViewportElement>
        <ScrollAreaBar orientation="horizontal" />
        {/* A parent of the group may clip, so the viewport's focus outline draws inside the root's
            edge on this sibling, after the positioned scrollbar, as in `ScrollArea.Root`. */}
        <FocusIndicator data-slot="attachment-group-focus-indicator" />
      </ScrollAreaPrimitive.Root>
    </AttachmentGroupContext.Provider>
  );
}

AttachmentRoot.displayName = "Attachment.Root";
AttachmentGroup.displayName = "Attachment.Group";
