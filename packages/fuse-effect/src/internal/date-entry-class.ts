import type * as View from "effect/ui/View";

import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { withinFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

import { withOwnStyle } from "./chart-style";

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

/**
 * The input with `--date-width`, one tabular digit per character of the locale's date pattern.
 * A native input's `size` counts the font's average character, which can cut off the year.
 *
 * @param element - The input builder.
 * @param pattern - The kit's date pattern.
 * @returns The builder with the date's text width in `ch`.
 */
export const withDateWidth = <B extends View.PartTarget<"input">>(element: B, pattern: string) =>
  withOwnStyle(element, `--date-width:${String(pattern.length)}ch`);

/** The focus-ring marker the date box's ring selects, as React Fuse's segments carry it. */
export const DATE_ENTRY_RING = { "data-focus-ring-control": "date-segment" } as const;
