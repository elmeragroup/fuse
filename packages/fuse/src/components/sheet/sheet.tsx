"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";
import { createContext, use } from "react";

import { Drawer as SheetPrimitive } from "@base-ui/react/drawer";
import type { VariantProps } from "tailwind-variants";

import {
  overlayLayer,
  overlayScrimVariants,
  overlayTitleClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { overlayCornerCloseClass } from "@elmeragroup/fuse-core/components/overlay/overlay-corner-close-class";
import {
  SIDE_TO_SWIPE_DIRECTION,
  sheetBodyClass,
  sheetContentInnerClass,
  sheetContentVariants,
  sheetDescriptionClass,
  sheetFooterClass,
  sheetHeaderClass,
  sheetOverlayMotionClass,
  sheetTopCloseClass,
  sheetViewportClass,
} from "@elmeragroup/fuse-core/components/sheet/sheet-variants";
import type { SheetSide } from "@elmeragroup/fuse-core/components/sheet/sheet-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useScrollStop } from "../../hooks/use-scroll-stop";
import { definedProps } from "../../internal/defined-props";
import { useOverlayRootOverride } from "../../internal/overlay-exclusion";
import { OverlayCloseButton } from "../overlay/overlay-close-button";
import { OverlayPortal } from "../overlay/overlay-portal";
import type { BackdropBlurProps, OverlayContainerProps } from "../overlay/overlay-props";

const SheetSideContext = createContext<SheetSide>("right");

export type SheetRootProps = Omit<
  ComponentProps<typeof SheetPrimitive.Root>,
  "swipeDirection" | "children"
> & {
  /**
   * The screen edge the panel slides in from. On touch, a swipe toward that edge dismisses
   * the sheet.
   */
  side?: SheetSide;
  /**
   * The sheet's trigger and content. They render inside Base UI's `VirtualKeyboardProvider`,
   * which keeps the panel above the on-screen keyboard.
   */
  children?: ReactNode;
};

/** Holds the sheet's open state and side, and connects its trigger to its panel. */
export function SheetRoot({ side = "right", children, ...props }: SheetRootProps): ReactElement {
  // A sheet in a SkeletonReveal's ghost stays closed: its root would lock the page's scroll.
  const override = useOverlayRootOverride();
  return (
    <SheetSideContext value={side}>
      <SheetPrimitive.Root swipeDirection={SIDE_TO_SWIPE_DIRECTION[side]} {...props} {...override}>
        <SheetPrimitive.VirtualKeyboardProvider>{children}</SheetPrimitive.VirtualKeyboardProvider>
      </SheetPrimitive.Root>
    </SheetSideContext>
  );
}

/** The button that opens the sheet. It renders a plain `button`. Pass `render` to render another element. */
export function SheetTrigger({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Trigger>): ReactElement {
  return (
    <SheetPrimitive.Trigger
      data-slot="sheet-trigger"
      className={mergeClassName(className, selfFocusRingClass)}
      {...props}
    />
  );
}

/** The button that closes the sheet. It renders a plain `button`. Pass `render` to render another element. */
export function SheetClose({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Close>): ReactElement {
  return (
    <SheetPrimitive.Close
      data-slot="sheet-close"
      className={mergeClassName(className, selfFocusRingClass)}
      {...props}
    />
  );
}

/** The portal that holds the scrim and panel. `Sheet.Content` renders one itself. */
export function SheetPortal(props: ComponentProps<typeof SheetPrimitive.Portal>): ReactElement {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

/** Props for `Sheet.Overlay`. */
type SheetOverlayProps = ComponentProps<typeof SheetPrimitive.Backdrop> & BackdropBlurProps;

/** The scrim behind the panel. `Sheet.Content` renders one itself. */
export function SheetOverlay({ className, backdropBlur = true, ...props }: SheetOverlayProps): ReactElement {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={mergeClassName(
        className,
        overlayScrimVariants({ backdropBlur }),
        sheetOverlayMotionClass,
        overlayLayer
      )}
      {...props}
    />
  );
}

export type SheetContentProps = ComponentProps<typeof SheetPrimitive.Popup> &
  VariantProps<typeof sheetContentVariants> & {
    /**
     * The panel's maximum width on the `left` and `right` sides, from the `sm` breakpoint up.
     * `sm` to `7xl` cap it at Tailwind's container width of the same name, and `8xl`, `9xl` and
     * `10xl` at 1366px, 1536px and 1920px, never past 90% of the viewport's width. Below `sm`,
     * and always on the `top` and `bottom` sides, the panel is full width and `size` does nothing.
     */
    size?: VariantProps<typeof sheetContentVariants>["size"];
    /**
     * Shows a close button, a ghost icon `Sheet.Close`, in the panel's top-right corner. A top sheet
     * at a partial snap point shows it 16px below the panel's visible top edge.
     */
    showCloseButton?: boolean;
  } & BackdropBlurProps &
  OverlayContainerProps & {
    /** The corner close button's accessible name. Defaults to the locale dictionary's `overlay.close`. */
    closeLabel?: string;
  };

/**
 * The sheet panel, with its scrim and portal.
 *
 * At a small snap point the panel's column can scroll. While it overflows, the column takes
 * `tabIndex` 0, so a keyboard user can Tab to it and scroll it, as `Sheet.Body` does.
 */
export function SheetContent({
  className,
  children,
  size = "md",
  showCloseButton = true,
  backdropBlur = true,
  container,
  closeLabel,
  ...props
}: SheetContentProps): ReactElement | null {
  const side = use(SheetSideContext);
  const [column, scrolls] = useScrollStop<HTMLDivElement>();

  return (
    <OverlayPortal portal={SheetPortal} container={container}>
      <SheetOverlay backdropBlur={backdropBlur} />
      <SheetPrimitive.Viewport
        data-slot="sheet-viewport"
        // One stacking level for Overlay and Viewport: Popup sits inside
        // Viewport, so it does not stamp a third overlay layer.
        className={cn(sheetViewportClass, overlayLayer)}>
        <SheetPrimitive.Popup
          data-slot="sheet-content"
          data-side={side}
          className={mergeClassName(className, sheetContentVariants({ size }))}
          {...definedProps(props)}>
          <SheetPrimitive.Content
            ref={column}
            data-slot="sheet-content-inner"
            {...(scrolls && { tabIndex: 0 })}
            className={sheetContentInnerClass}>
            {children}
            {showCloseButton ? (
              <SheetPrimitive.Close
                data-slot="sheet-close"
                render={
                  <OverlayCloseButton
                    label={closeLabel}
                    className={cn(overlayCornerCloseClass, side === "top" ? sheetTopCloseClass : undefined)}
                  />
                }
              />
            ) : null}
          </SheetPrimitive.Content>
        </SheetPrimitive.Popup>
      </SheetPrimitive.Viewport>
    </OverlayPortal>
  );
}

/** Stacks the title and description at the top of the panel. */
export function SheetHeader({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="sheet-header" className={cn(sheetHeaderClass, className)} {...props} />;
}

/**
 * The panel's scrolling region. The header and footer stay in place while the body scrolls.
 * At a small snap point, the whole column can scroll to keep focused controls in view.
 *
 * While its content overflows, the body takes `tabIndex` 0, so a keyboard user can Tab to it and
 * scroll it with the browser's scrolling keys, as `Table.Root`'s viewport does. Overflow is the only
 * condition, so a body holding a control keeps the stop. A body that fits writes no `tabIndex`. The
 * server renders no stop, and the first measure after mount adds it.
 */
export function SheetBody({ className, ref, ...props }: ComponentProps<"div">): ReactElement {
  const [region, scrolls] = useScrollStop<HTMLDivElement>();
  const attach = useMergedRefs(ref, region);
  return (
    <div
      ref={attach}
      data-slot="sheet-body"
      {...(scrolls && { tabIndex: 0 })}
      className={cn(sheetBodyClass, className)}
      {...definedProps(props)}
    />
  );
}

/** The sheet's actions, stacked at the bottom of the panel. */
export function SheetFooter({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="sheet-footer" className={cn(sheetFooterClass, className)} {...props} />;
}

/** The sheet's title, which names the panel. */
export function SheetTitle({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Title>): ReactElement {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={mergeClassName(className, overlayTitleClass)}
      {...props}
    />
  );
}

/** The sheet's description, which describes the panel. */
export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Description>): ReactElement {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={mergeClassName(className, sheetDescriptionClass)}
      {...props}
    />
  );
}

SheetRoot.displayName = "Sheet.Root";
SheetTrigger.displayName = "Sheet.Trigger";
SheetClose.displayName = "Sheet.Close";
SheetPortal.displayName = "Sheet.Portal";
SheetOverlay.displayName = "Sheet.Overlay";
SheetContent.displayName = "Sheet.Content";
SheetHeader.displayName = "Sheet.Header";
SheetBody.displayName = "Sheet.Body";
SheetFooter.displayName = "Sheet.Footer";
SheetTitle.displayName = "Sheet.Title";
SheetDescription.displayName = "Sheet.Description";
