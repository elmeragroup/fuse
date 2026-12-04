/**
 * The class strings of ScrollArea's viewport, scrollbar and thumb, shared by React Fuse and
 * fuse-effect. Each renderer merges a consumer's class after the part's own. They are
 * package-private.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { overlayFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

/** The viewport, rounded with its root, which draws its focus ring on the sibling indicator. */
export const scrollAreaViewportClass = cn("rounded-[inherit]", overlayFocusRingControlClass);

/** A scrollbar's track on either axis. */
export const scrollAreaBarClass = cn("flex touch-none p-px select-none");

/** A vertical scrollbar's track. */
export const scrollAreaVerticalBarClass = cn("w-2.5 border-l border-l-transparent");

/** A horizontal scrollbar's track. */
export const scrollAreaHorizontalBarClass = cn("h-2.5 flex-col border-t border-t-transparent");

/** A scrollbar's thumb. */
export const scrollAreaThumbClass = cn("relative flex-1 rounded-full mark-fill-border");
