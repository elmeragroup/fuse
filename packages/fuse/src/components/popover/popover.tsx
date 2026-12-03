"use client";

import type { ComponentProps, ReactElement } from "react";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { definedProps } from "../../internal/defined-props";
import { OverlayPortal } from "../overlay/overlay-portal";
import type { OverlayContainerProps, OverlayPositionerProps } from "../overlay/overlay-props";
import { popoverVariants } from "./popover-variants";

const popoverSlots = popoverVariants();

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
     * on both axes and then tries the side at the end of the other axis.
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
        className={overlayPositionerClass}>
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={mergeClassName(className, popoverSlots.content())}
          {...props}>
          {children}
          {showArrow ? (
            <PopoverPrimitive.Arrow className="relative block h-1.5 w-3 overflow-clip before:absolute before:bottom-0 before:left-1/2 before:h-[calc(6px*sqrt(2))] before:w-[calc(6px*sqrt(2))] before:[transform:translate(-50%,50%)_rotate(45deg)] before:border before:border-border before:bg-popover before:content-[''] data-[side=bottom]:top-[-6px] data-[side=left]:right-[-9px] data-[side=left]:rotate-90 data-[side=right]:left-[-9px] data-[side=right]:-rotate-90 data-[side=top]:bottom-[-6px] data-[side=top]:rotate-180" />
          ) : null}
        </PopoverPrimitive.Popup>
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
