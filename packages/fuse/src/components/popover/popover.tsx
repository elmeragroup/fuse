"use client";

import type { ComponentProps, ReactElement } from "react";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { popoverArrowClass } from "@elmeragroup/fuse-core/components/popover/popover-arrow-class";
import { popoverVariants } from "@elmeragroup/fuse-core/components/popover/popover-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { definedProps } from "../../internal/defined-props";
import { OverlayPortal } from "../overlay/overlay-portal";
import type { OverlayContainerProps, OverlayPositionerProps } from "../overlay/overlay-props";

const popoverSlots = popoverVariants();

// Base UI places the positioner at the start of its containing block and moves it with a
// transform, so a popup without a set width, such as PopoverInfoButton's, could grow as wide as
// that whole block and end past the collision padding. The cap holds it to the width Base UI
// reports free on its side.
const positionerClass = cn(overlayPositionerClass, "max-w-(--available-width)");

/** The popover's root, which holds its open state and connects its trigger to its popup. */
export function PopoverRoot(props: ComponentProps<typeof PopoverPrimitive.Root>): ReactElement {
  return <PopoverPrimitive.Root {...props} />;
}

/**
 * The button that opens and closes the popover. It renders a plain `button`; pass `render` to render
 * another element.
 */
export function PopoverTrigger({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Trigger>): ReactElement {
  return (
    <PopoverPrimitive.Trigger
      data-slot="popover-trigger"
      className={mergeClassName(className, selfFocusRingClass)}
      {...props}
    />
  );
}

export type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Popup> &
  OverlayPositionerProps<ComponentProps<typeof PopoverPrimitive.Positioner>> & {
    /**
     * Classes for the popup, merged after its recipe, so a conflicting one wins. The default width
     * narrows to the room on the popup's side, and a width class replaces it. An auto width, such
     * as `w-auto`, sizes the popup to its content, no wider than that room. Content that cannot
     * narrow to that room, such as a table or a fixed-width image, scrolls the whole popup
     * sideways. Hold it in an element with `overflow-x-auto`, or add `min-w-min` so the popup grows
     * around it, as `DatePicker.Popup` does. A set width, such as `w-80`, does not narrow, so pair
     * it with `max-w-(--available-width)`. The popup is at most as tall as the room on its side and
     * scrolls its content past that. A `max-h-*` class replaces the cap, so fold the cap into it, as
     * `max-h-[min(24rem,var(--available-height))]` does. The scroll cuts a child's shadow, ring or
     * outline that lies past the popup's box. Add `overflow-visible` to keep it on a popup that
     * never needs to scroll. The popup is `relative`, so an `absolute` element in it is placed from
     * the popup and scrolls with it. A part in the popup keeps its own height, unless a class on it
     * sets its `flex-shrink`. A direction class, such as `flex-row`, replaces the popup's stack, and
     * the parts of that row shrink as in any row. A direction class under a breakpoint, such as
     * `sm:flex-row`, keeps the parts of that row from shrinking, so they can scroll the popup
     * sideways. Add `*:shrink` under the same breakpoint, such as `sm:*:shrink`, beside it.
     */
    className?: ComponentProps<typeof PopoverPrimitive.Popup>["className"];
    /**
     * Whether the popup shows an arrow on its edge that points at the trigger, or at `anchor` when
     * set.
     */
    showArrow?: boolean;
    /**
     * The element, ref or virtual element the popup is placed against, in place of the trigger.
     * The trigger still opens and closes the popup, reports its state and takes focus back when
     * the popup closes. A controlled popover with no trigger opens against the anchor. In that case,
     * handle the opener's `aria-expanded` and focus return. The popup follows the anchor as it moves
     * or resizes, except when a transform shrinks the anchor within its last box. Pass a new anchor
     * then, such as a new virtual element, to place the popup again.
     */
    anchor?: ComponentProps<typeof PopoverPrimitive.Positioner>["anchor"];
    /**
     * The space the popup keeps from the edge of the viewport or its clipping ancestor, in pixels.
     * Pass an object, such as `{ top: 64 }`, to clear a sticky header on one side. Defaults to
     * Base UI's `5`.
     */
    collisionPadding?: ComponentProps<typeof PopoverPrimitive.Positioner>["collisionPadding"];
    /**
     * How the popup avoids the edge of the viewport or its clipping ancestor: whether it flips to
     * the other side or shifts along it, per axis. Defaults to Base UI's popover setting, which flips
     * on both axes and then tries the side at the end of the other axis. So a popup taller than the
     * room above and below the trigger opens beside it. Pass `{ fallbackAxisSide: "none" }` to keep
     * it above or below, where it scrolls.
     */
    collisionAvoidance?: ComponentProps<typeof PopoverPrimitive.Positioner>["collisionAvoidance"];
  } & OverlayContainerProps;

/**
 * The popover popup, with its positioner and portal. It publishes `--inner-corner`, its corner
 * less its padding, for parts that round with `rounded-inner`.
 */
export function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  showArrow = false,
  anchor,
  collisionPadding,
  collisionAvoidance,
  children,
  container,
  ...props
}: PopoverContentProps): ReactElement | null {
  return (
    <OverlayPortal portal={PopoverPrimitive.Portal} container={container}>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        anchor={anchor}
        {...definedProps({ collisionPadding, collisionAvoidance })}
        className={positionerClass}>
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={mergeClassName(className, popoverSlots.content())}
          {...props}>
          {children}
        </PopoverPrimitive.Popup>
        {showArrow ? (
          <PopoverPrimitive.Arrow data-slot="popover-arrow" className={popoverArrowClass} />
        ) : null}
      </PopoverPrimitive.Positioner>
    </OverlayPortal>
  );
}

/** The stack of the title and description. */
export function PopoverHeader({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="popover-header" className={cn(popoverSlots.header(), className)} {...props} />;
}

/** The popover's title, which names the popup. */
export function PopoverTitle({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Title>): ReactElement {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={mergeClassName(className, popoverSlots.title())}
      {...props}
    />
  );
}

/** The popover's description, which describes the popup. */
export function PopoverDescription({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Description>): ReactElement {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={mergeClassName(className, popoverSlots.description())}
      {...props}
    />
  );
}

PopoverRoot.displayName = "Popover.Root";
PopoverTrigger.displayName = "Popover.Trigger";
PopoverContent.displayName = "Popover.Content";
PopoverHeader.displayName = "Popover.Header";
PopoverTitle.displayName = "Popover.Title";
PopoverDescription.displayName = "Popover.Description";
