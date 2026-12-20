import { cn } from "../../styles/cn";

/**
 * The classes of the Popover arrow: a 12 by 6 pixel box that clips a square, turned 45 degrees and
 * drawn with the popup's fill and border, to a triangle. Each `data-side` moves the box onto the
 * popup's edge that faces the trigger and turns it to point there. A logical side, `inline-start`
 * or `inline-end`, takes the edge and turn of the physical side it shows on, which flips in RTL.
 * Both renderers draw the arrow with it.
 *
 * The arrow is drawn after the popup, inside the positioner, so the popup's scroll and its open
 * and close transforms do not clip or move it. It reads the popup's open and close state as its
 * `peer`. It fades in and out with the popup's 100ms opacity transition, and on opening it slides
 * in the 8px the popup slides, from the trigger's side, so it stays on the popup's edge. The slide
 * sits under `motion-safe:`, as the popup's does, so under reduced motion the arrow only fades.
 */
export const popoverArrowClass = cn(
  "relative block h-1.5 w-3 overflow-clip before:absolute before:bottom-0 before:left-1/2 before:h-[calc(6px*sqrt(2))] before:w-[calc(6px*sqrt(2))] before:[transform:translate(-50%,50%)_rotate(45deg)] before:border before:border-border before:bg-popover before:content-[''] data-[side=bottom]:top-[-6px] data-[side=left]:right-[-9px] data-[side=left]:rotate-90 data-[side=right]:left-[-9px] data-[side=right]:-rotate-90 data-[side=top]:bottom-[-6px] data-[side=top]:rotate-180",
  "data-[side=inline-end]:start-[-9px] data-[side=inline-end]:-rotate-90 data-[side=inline-start]:end-[-9px] data-[side=inline-start]:rotate-90 data-[side=inline-end]:rtl:rotate-90 data-[side=inline-start]:rtl:-rotate-90",
  "transition-opacity duration-100 ease-[ease] peer-data-ending-style:opacity-0 peer-data-starting-style:opacity-0 motion-safe:transition-[opacity,translate]",
  "motion-safe:peer-data-starting-style:data-[side=bottom]:-translate-y-2 motion-safe:peer-data-starting-style:data-[side=inline-end]:-translate-x-2 motion-safe:peer-data-starting-style:data-[side=inline-start]:translate-x-2 motion-safe:peer-data-starting-style:data-[side=left]:translate-x-2 motion-safe:peer-data-starting-style:data-[side=right]:-translate-x-2 motion-safe:peer-data-starting-style:data-[side=top]:translate-y-2 motion-safe:peer-data-starting-style:data-[side=inline-end]:rtl:translate-x-2 motion-safe:peer-data-starting-style:data-[side=inline-start]:rtl:-translate-x-2"
);
