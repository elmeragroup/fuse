import { popoverShellClass } from "../../styles/inner-corner/popover";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";
import { overlayTimedPopupClass } from "../overlay/overlay-classes";

/**
 * The module-private recipe for the Popover popup and its header. It is not exported from
 * `@elmeragroup/fuse/popover`. The arrow's classes are in `popover-arrow-class.ts`.
 *
 * - `content` is the shared timed popup on the Popover shell, which rounds, pads and publishes
 *   `--inner-corner`, with the shared focus ring. Its width is 18rem, 288px at the default text
 *   size, or the `--available-width` the positioner reports free on its side when that is less.
 *   The narrowing is part of the width, so a width class passed to the popup replaces both. An
 *   auto width, such as `w-auto`, sizes the popup to its content, no wider than the room on its
 *   side. Content that cannot narrow to that room, such as a table or a fixed-width image, scrolls
 *   the whole popup sideways unless an element with `overflow-x-auto` holds it or the popup takes
 *   `min-w-min`. A set width, such as `w-80`, does not narrow, so pair it with
 *   `max-w-(--available-width)`. Its height is at most the `--available-height` the positioner
 *   reports free on its side, and the popup scrolls its content past that. A `max-h-*` class
 *   replaces the cap. Its scroll padding matches its padding, so a control that takes focus by Tab
 *   scrolls clear of the popup's edge with its focus ring. The scroll cuts a child's shadow, ring or
 *   outline that lies past the popup's box. It is `relative`, so an `absolute` element in it, such
 *   as an `sr-only` span, is placed from the popup and scrolls with it. The arrow sits beside it in
 *   the positioner, outside the scroll, and reads its open and close state as its `peer`. It stacks
 *   its parts 16px apart, and a part keeps its own height when the popup scrolls, unless a class on
 *   the part sets its `flex-shrink`. A direction class, such as `flex-row`, replaces the stack, and
 *   the parts of that row shrink as in any row. A direction class under a breakpoint, such as
 *   `sm:flex-row`, leaves the stack's class in place, so the parts of that row keep their width
 *   and can scroll the popup sideways. Such a popup takes `*:shrink` under the same breakpoint,
 *   such as `sm:*:shrink`, beside it. It breaks a word too long for its line, such as a
 *   URL, with `wrap-break-word`. An item of a consumer's flex row or grid inherits that but never shrinks
 *   below its longest word, so the row or grid keeps its values whole. A URL inside such an item
 *   scrolls the popup sideways unless the item has `min-w-0`.
 * - `header` stacks the title and description 4px apart at 14px.
 * - `title` is Medium weight and balances its lines.
 * - `description` is muted and avoids a short last line.
 */
export const popoverVariants = tv({
  slots: {
    content: [
      selfFocusRingClass,
      overlayTimedPopupClass,
      popoverShellClass,
      "peer text-sm relative flex max-h-(--available-height) w-[min(18rem,var(--available-width,18rem))] scroll-py-(--surface-pad-md) flex-col gap-4 overflow-y-auto wrap-break-word [:where(&.flex-col>*)]:shrink-0",
    ],
    header: "text-sm flex flex-col gap-1",
    title: "font-medium text-balance",
    description: "text-pretty text-muted-foreground",
  },
});
