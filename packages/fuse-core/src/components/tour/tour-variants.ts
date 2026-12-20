/* oxlint-disable elmera/no-hardcoded-density-metrics -- The popup reads `--control-h-sm` only as its
height floor. The tour's gaps and dots are its own layout, not control metrics. */

import {
  overlayGlidingPopupClass,
  overlayLayer,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { popoverShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/popover";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/** The primary-color ring around a step's element, which every highlight of the element shares. */
const tourOutlineClass = cn("ring-2 ring-primary");

/**
 * The module-private recipe for the tour popup and its parts.
 *
 * - `popup` is the shared gliding popup on the Popover shell, `Popover.Content`'s timed popup with
 *   the glide between steps. It is 320px wide, or the viewport less 32px, with its parts 12px apart.
 *   It scrolls at the available height. Its parts keep their own height, so a part that clips its
 *   overflow, such as a clamped description, scrolls with the rest instead of losing its end. A
 *   part's own flex class, such as `flex-1`, wins over that default.
 *   The popup never shrinks below `--control-h-sm`, the height of Close and the footer's buttons.
 *   That height is 64px dense and 72px comfortable at 200% text. Where a tall target leaves less
 *   room, each of them still shows whole once scrolled to. A floor that also fit the insets, 114px
 *   and 138px, would start the popup above the viewport where the positioner offers about 100px
 *   above a target. Core's `watchTourRoom` counts a side as room only at that height, so a step
 *   that leaves less on every side shifts the popup onto its element.
 * - `header` keeps the title or progress at the start and the close button at the end, even
 *   when a breakpoint hides a second close button.
 * - `progress` is the muted count, on one line, with its dots, which wrap when the count needs the
 *   room; `dot` marks the shown step in the primary color.
 * - `title` and `description` match Popover's, and break a word too long for the line.
 * - `footer` sets Skip at the start and Prev and Next at the end, and wraps them when they don't fit.
 * - `announcement` hides the live region that announces the step.
 * - `outline` rings a step's lit element in the primary color, so the spotlight's hole reads on any
 *   page, dark ones included, where the scrim's tint barely shows.
 * - `highlight` places a box over the step's element from the `--tour-highlight-*` properties
 *   `TourHighlight` writes, and takes no pointer.
 * - `ring` is the same outline on the overlay layer, for `Tour.Ring`.
 * - `beacon` centers `beaconDot`, a 10px primary dot, over `beaconPulse`, a copy that grows and fades
 *   three times when motion is allowed, so the beacon never moves for longer than WCAG's five
 *   seconds.
 */
export const tourVariants = tv({
  slots: {
    popup: [
      selfFocusRingClass,
      overlayGlidingPopupClass,
      popoverShellClass,
      "text-sm flex max-h-[max(var(--available-height),var(--control-h-sm))] w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto [:where(&>*)]:shrink-0",
    ],
    header: "flex items-center justify-between gap-2 [&>[data-slot=tour-close]]:ms-auto",
    progress:
      "text-xs flex min-w-0 flex-wrap items-center gap-2 whitespace-nowrap text-muted-foreground tabular-nums",
    dots: "flex min-w-0 flex-wrap items-center gap-1",
    dot: "size-1.5 rounded-full mark-fill-muted-foreground/30 data-current:forced-highlight data-current:mark-fill-primary",
    title: "font-medium text-balance wrap-anywhere",
    description: "text-pretty wrap-anywhere text-muted-foreground",
    footer: "flex flex-wrap items-center justify-end gap-2",
    skip: "me-auto",
    announcement: "sr-only",
    outline: tourOutlineClass,
    highlight:
      "pointer-events-none fixed top-0 left-0 h-(--tour-highlight-h) w-(--tour-highlight-w) translate-x-(--tour-highlight-x) translate-y-(--tour-highlight-y) rounded-(--tour-highlight-r)",
    ring: [tourOutlineClass, overlayLayer],
    beacon: "relative",
    beaconDot: "size-2.5 rounded-full mark-fill-primary",
    // Forced-colors mode paints the pulse's fill in the canvas color, over the dot. The pulse is
    // decoration and the dot carries the meaning, so that mode hides the pulse.
    beaconPulse:
      "absolute inset-0 m-auto size-2.5 rounded-full bg-primary motion-safe:animate-[ping_1s_cubic-bezier(0,0,0.2,1)_3] forced-colors:hidden",
  },
});
