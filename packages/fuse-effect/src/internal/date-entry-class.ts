import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { withinFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * The classes of a text input inside a date box, where React Fuse draws its segments: it fills the
 * box's row, has no box of its own, takes the segments' 2px inset and tabular figures, and gives
 * its focus ring to the box, which rings while a `date-segment` focus-ring control inside it is
 * keyboard-focused. Every class is in React Fuse's prebuilt sheet, so the standalone path draws it.
 */
export const dateEntryInputClass = cn(
  "min-w-0 flex-1 cursor-text self-stretch bg-transparent p-0.5 text-foreground tabular-nums",
  "placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:text-muted-foreground",
  withinFocusRingControlClass
);

/** The focus-ring marker the date box's ring selects, as React Fuse's segments carry it. */
export const DATE_ENTRY_RING = { "data-focus-ring-control": "date-segment" } as const;
