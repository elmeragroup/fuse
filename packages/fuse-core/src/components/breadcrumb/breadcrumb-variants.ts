import { cn } from "../../styles/cn";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";

/**
 * The module-private recipe for Breadcrumb's parts. It is not exported from
 * `@elmeragroup/fuse/breadcrumb`. Every part is `fixed` in `density-roles.ts`, so no slot reads a density metric.
 *
 * - `list` sets the trail's type and its muted text color, which the links, the separators and the
 *   ellipsis inherit. It wraps the trail onto more lines where the trail runs out of room, and its
 *   gap widens from `sm:`. A word too long for a line breaks inside the word. It uses
 *   `wrap-break-word`, not `wrap-anywhere`, so the trail's min-content width stays its longest
 *   word. In a flex row or a `1fr` or `auto` grid track, a sibling that can shrink gives up its room
 *   before a word that fits splits. Where the row or track is narrower than that word, the trail
 *   runs past it unless the consumer gives the root `min-w-0`.
 * - `list` also sets both halves of each item-and-separator pair. An item a separator follows keeps
 *   a 2rem end margin, and the separator's start margin of -2rem pulls it back into that room. A
 *   wrapping trail then breaks after a separator and never before one, and a trail that fits one
 *   line keeps its spacing. The room covers the separator's width, its end margin and the gap, 2rem
 *   together. The rule's specificity is above a consumer's margin class on either part, so no such
 *   class removes one half.
 * - `item` lays out one entry of the trail. An item a separator follows is at most the list's width
 *   less the 2rem room, and any other item at most the list's width. Both arms have zero
 *   specificity, so a consumer's width class, such as `max-w-40`, wins. An item with element children
 *   is a row, and each child can shrink to the item's width, so a word wider than the list breaks
 *   inside the child. An `<svg>` child keeps its width. An item of text alone is a block, where its
 *   text breaks the same way. Each arm has zero specificity, so a consumer's plain class, such as
 *   `hidden`, wins. Text beside an element child is an anonymous flex item that cannot shrink below
 *   its longest word.
 * - `link` turns `foreground` on hover and draws the shared focus ring on itself.
 * - `page` draws the current page in `foreground` at the normal weight.
 * - `separator` sizes the `<svg>` it holds to 14px, the default CaretRight or a consumer's icon.
 * - `ellipsis` centers its 16px dots in a 20px box.
 */
export const breadcrumbVariants = tv({
  slots: {
    list: cn(
      "text-sm sm:gap-2.5 flex flex-wrap items-center gap-1.5 wrap-break-word text-muted-foreground",
      "[&>[data-slot=breadcrumb-item]:has(+[data-slot=breadcrumb-separator])]:me-8",
      "[&>[data-slot=breadcrumb-item]+[data-slot=breadcrumb-separator]]:-ms-8"
    ),
    item: cn(
      "[:where(&:has(+[data-slot=breadcrumb-separator]))]:max-w-[calc(100%-2rem)] [:where(&:not(:has(+[data-slot=breadcrumb-separator])))]:max-w-full",
      "items-center gap-1.5 [:where(&:has(>*))]:inline-flex [:where(&:not(:has(>*)))]:block [:where(&>*)]:min-w-0 [:where(&>svg)]:shrink-0"
    ),
    // oxlint-disable-next-line fuse/state-face -- breadcrumb links have no disabled state
    link: cn("transition-colors hover:text-foreground", selfFocusRingClass),
    page: "font-normal text-foreground",
    separator: "[&>svg]:size-3.5",
    ellipsis: "flex size-5 items-center justify-center [&>svg]:size-4",
  },
});
