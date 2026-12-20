/**
 * The class strings of ScrollArea's viewport, scrollbar and thumb, shared by React Fuse and
 * fuse-effect. Each renderer merges a consumer's class after the part's own. They are
 * package-private.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { overlayFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * The viewport, rounded with its root, which draws its focus ring on the sibling indicator. Both
 * kits write an inline `overflow: scroll` on it, so content wider than the viewport would scroll it
 * sideways under a wheel or a swipe with no scrollbar to show it. The viewport hides its sideways
 * overflow unless a sibling carries the `data-orientation="horizontal"` both kits write on a
 * horizontal scrollbar, so a renamed `data-slot` or the kit's own scrollbar still scrolls it. It is
 * important, to outrank the inline style, and sits in `:where()`. A scrollbar mounts only while its
 * axis overflows, unless kept mounted, so an area with a horizontal bar and no sideways overflow
 * has nothing to scroll. Hidden overflow still scrolls under focus, so in a composed area with no
 * horizontal bar, focus on a control past the viewport's edge moves it sideways, and no wheel moves
 * it back. Fuse's own vertical area clips its content's sideways overflow instead, which leaves the
 * viewport no sideways range.
 */
export const scrollAreaViewportClass = cn(
  "rounded-[inherit]",
  "[:where(:not(:has(>[data-orientation=horizontal]))>&)]:overflow-x-hidden!",
  overlayFocusRingControlClass
);

/** A scrollbar's track on either axis. */
export const scrollAreaBarClass = cn("flex touch-none p-px select-none");

/** A vertical scrollbar's track. */
export const scrollAreaVerticalBarClass = cn("w-2.5 border-l border-l-transparent");

/** A horizontal scrollbar's track. */
export const scrollAreaHorizontalBarClass = cn("h-2.5 flex-col border-t border-t-transparent");

/** A scrollbar's thumb. */
export const scrollAreaThumbClass = cn("relative flex-1 rounded-full mark-fill-border");
