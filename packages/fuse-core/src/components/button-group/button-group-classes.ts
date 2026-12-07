/**
 * The class strings of ButtonGroup's separator and text parts, shared by React Fuse and fuse-effect.
 * Each renderer merges a consumer's class after the part's own. They are package-private.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";

/**
 * The separator's hairline, merged after Separator's own. No inset at either end: Button paints its
 * fill under its border, so a shorter line would leave a notch of page where it stops.
 */
export const buttonGroupSeparatorClass = cn(
  "relative self-stretch mark-fill-input data-horizontal:w-auto data-vertical:h-auto"
);

/** A static text segment that sits flush with the Buttons beside it. */
export const buttonGroupTextClass = cn(
  "text-sm font-medium shadow-xs flex items-center gap-2 rounded-md border bg-muted px-2.5 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
);
