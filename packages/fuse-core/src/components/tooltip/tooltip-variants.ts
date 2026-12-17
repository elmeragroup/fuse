import { tooltipShellClass } from "../../styles/inner-corner/tooltip";
import { tv } from "../../styles/tv";
import { overlayPopupMotionClass } from "../overlay/overlay-classes";

/**
 * The module-private recipe for the Tooltip popup and its arrow. `@elmeragroup/fuse/tooltip` does
 * not export it.
 *
 * - `popup` takes the shared motion set but not the composed popup surface or the timing rung.
 *   It inverts the fill and has no ring, and `ring-0` could not remove the surface's
 *   `ring-foreground/10`, because width and color are separate tailwind-merge conflict groups.
 *   It has no timing on purpose. The Tooltip shell rounds and pads it, and it is at most 320px
 *   wide. It breaks a word too long for its line, such as a URL or an email address, with
 *   `wrap-anywhere`. The popup is `inline-flex`, so each bare text run beside an inline element is
 *   a flex item that may then shrink below one word. The content's JSDoc tells consumers to hold
 *   such text in one element.
 * - `arrow` is a 10px square in the popup's fill, turned 45° and pulled half out of the popup's
 *   edge on its side. Base UI writes its offset along that edge inline. A logical side,
 *   `inline-start` or `inline-end`, pulls it out of the logical edge that faces the trigger, which
 *   is the right edge in RTL for `inline-start`.
 */
export const tooltipVariants = tv({
  slots: {
    popup: [
      overlayPopupMotionClass,
      tooltipShellClass,
      "max-w-xs text-xs inline-flex w-fit items-center gap-1.5 bg-foreground text-pretty wrap-anywhere text-background",
    ],
    arrow:
      "size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=inline-end]:-start-1 data-[side=inline-end]:top-1/2! data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:-end-1 data-[side=inline-start]:top-1/2! data-[side=inline-start]:-translate-y-1/2 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5",
  },
});
