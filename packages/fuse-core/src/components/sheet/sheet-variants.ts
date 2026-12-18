import { cn } from "../../styles/cn";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";
import { overlayModalFillClass, overlaySizeVariants } from "../overlay/overlay-classes";

/**
 * Maps each `side` to Base UI Drawer's `swipeDirection`, so a swipe toward the anchored edge
 * dismisses the sheet. The sheet derives the direction from `side` and never exposes it as a
 * prop of its own.
 */
export const SIDE_TO_SWIPE_DIRECTION = {
  top: "up",
  right: "right",
  bottom: "down",
  left: "left",
} as const;

/** The screen edge a sheet slides in from. */
export type SheetSide = keyof typeof SIDE_TO_SWIPE_DIRECTION;

/**
 * The shared self ring, drawn inset: the panel meets the screen's edge, and the panel clips anything
 * a region inside it draws outside that region, such as the scrolling column and body, which are
 * keyboard stops while they overflow (#1567).
 */
// oxlint-disable-next-line elmera/no-local-focus-ring -- the shared self ring, drawn inset
const insetSelfRingClass = cn(selfFocusRingClass, "focus-visible:-outline-offset-2 focus-visible:ring-inset");

/**
 * The recipe for the sheet panel, with its width axis. Each `data-side` pins the panel to its edge,
 * slides it in from there, and follows the drawer's swipe variables while a swipe runs. A top or
 * bottom panel also rests at the drawer's `--drawer-snap-point-offset`, as Base UI's Drawer docs
 * apply it, so a sheet with `snapPoints` shows only its snap point's height. A top or bottom panel
 * grows with its content up to the viewport's height. Past that the body scrolls, and the whole
 * column scrolls once the header, the footer and the body's minimum height don't fit.
 * Focused from the keyboard, the panel draws the self focus ring in place of the browser's
 * outline, as Dialog's popup does, but inside its edge, since the panel meets the screen's edge.
 * In forced colors, which drop the ring, its fallback outline sits inside the edge too.
 */
export const sheetContentVariants = tv({
  base: cn(
    overlayModalFillClass,
    insetSelfRingClass,
    // The `size` axis below sets `--overlay-width`. These two selectors apply the cap to the
    // left and right sides from `sm` up, so the axis needs no per-side copy of each size.
    "data-[side=left]:sm:max-w-(--overlay-width) data-[side=right]:sm:max-w-(--overlay-width)",
    // A grid measures the full column before resolving its percentage height. The column can
    // then fit the visible part without changing the height the drawer measures for snapping.
    // The row must shrink with a capped panel or the footer can still fall below a snap point.
    "max-h-full grid-rows-[minmax(0,1fr)] data-[side=bottom]:grid data-[side=top]:grid",
    "data-[side=bottom]:[--sheet-hidden-height:var(--drawer-snap-point-offset,0px)]",
    // Base UI registers `--drawer-snap-point-offset` without inheritance, so a top panel copies
    // its size into a variable its children read, as the kit's Drawer docs alias its variables.
    // `sheetTopCloseClass` reads it.
    "data-[side=top]:[--sheet-hidden-height:max(var(--drawer-snap-point-offset,0px),-1*var(--drawer-snap-point-offset,0px))]",
    "text-sm shadow-lg ease-out pointer-events-auto fixed bg-clip-padding transition-transform duration-200 data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)*150ms)] data-ending-style:ease-[cubic-bezier(0.23,1,0.32,1)] data-swiping:transition-none data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:[transform:translateY(calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)))] data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:[transform:translateY(100%)] data-[side=bottom]:data-starting-style:[transform:translateY(100%)] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-full data-[side=left]:[transform:translateX(var(--drawer-swipe-movement-x,0px))] data-[side=left]:border-r data-[side=left]:data-ending-style:[transform:translateX(-100%)] data-[side=left]:data-starting-style:[transform:translateX(-100%)] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-full data-[side=right]:[transform:translateX(var(--drawer-swipe-movement-x,0px))] data-[side=right]:border-l data-[side=right]:data-ending-style:[transform:translateX(100%)] data-[side=right]:data-starting-style:[transform:translateX(100%)] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:[transform:translateY(calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px)))] data-[side=top]:border-b data-[side=top]:data-ending-style:[transform:translateY(-100%)] data-[side=top]:data-starting-style:[transform:translateY(-100%)]"
  ),
  variants: {
    // The base selectors above apply it to the left and right sides from `sm` up. Top and
    // bottom panels are `h-auto` and full width, so the axis does nothing for them.
    size: overlaySizeVariants.variants.size,
  },
  defaultVariants: {
    size: "md",
  },
});

/**
 * The corner close button's place on a top panel, after `overlayCornerCloseClass`. At a partial snap
 * point a top panel hides part of its height above the viewport, so the button moves down by that
 * much and stays 16px below the panel's visible top. The panel's recipe writes that height to
 * `--sheet-hidden-height`, as the size of `--drawer-snap-point-offset`, which Base UI writes
 * negative for a top drawer and Effect UI's kit writes positive. The offset changes only when the
 * panel settles, so during a swipe the button moves with the panel. A bottom panel shows its top
 * edge at every snap point and keeps the corner class alone.
 */
export const sheetTopCloseClass = cn("top-[calc(1rem+var(--sheet-hidden-height,0px))]");

/** The scrim's motion: it fades in and out, and holds still while a swipe runs. */
export const sheetOverlayMotionClass = cn(
  "fixed inset-0 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:transition-none"
);

/** The viewport the panel sits in: a fixed layer over the page that lets presses through. */
export const sheetViewportClass = cn("pointer-events-none fixed inset-0");

/**
 * The panel's inner column, which stacks the header, body and footer. At a small snap point the
 * column scrolls, and while it overflows it is a keyboard stop with an inset focus ring, as the body is.
 */
export const sheetContentInnerClass = cn(
  "flex h-full w-full flex-col gap-(--surface-gap-lg) overflow-y-auto",
  "[:is([data-side=top],[data-side=bottom])>&]:h-[calc(100%-var(--sheet-hidden-height,0px))] [[data-side=top]>&]:self-end",
  insetSelfRingClass
);

/** The header that stacks the title and description at the top of the panel. */
// oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- keep the title and description 0.375rem apart at both densities
export const sheetHeaderClass = cn("flex flex-col gap-1.5 px-(--surface-pad-lg) pt-(--surface-pad-lg)");

/**
 * The scrolling body, which takes the height the header and footer leave. While it overflows it is
 * a keyboard stop (#1567), and its focus ring is drawn inset, since the panel's column clips
 * anything drawn outside the body.
 */
export const sheetBodyClass = cn(
  // Large text or a small snap point can leave the header and footer no room for the body. It
  // keeps room for a focused large control, and the column scrolls instead. An empty body can
  // shrink to nothing.
  "min-h-(--control-h-lg) flex-1 space-y-(--surface-gap-xl) overflow-y-auto px-(--surface-pad-lg) empty:min-h-0",
  insetSelfRingClass
);

/** The footer that stacks the actions at the bottom of the panel. */
// oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- the 0.5rem space between actions is independent of each control's internal gap
export const sheetFooterClass = cn("mt-auto flex flex-col gap-2 p-(--surface-pad-lg)");

/** The description under the title. */
export const sheetDescriptionClass = cn("text-base text-pretty text-muted-foreground");
