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
 * - `item` lays out one entry of the trail, no wider than the list. An item with element children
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
    list: "text-sm sm:gap-2.5 flex flex-wrap items-center gap-1.5 wrap-break-word text-muted-foreground",
    item: "max-w-full items-center gap-1.5 [:where(&:has(>*))]:inline-flex [:where(&:not(:has(>*)))]:block [:where(&>*)]:min-w-0 [:where(&>svg)]:shrink-0",
    // oxlint-disable-next-line fuse/state-face -- breadcrumb links have no disabled state
    link: cn("transition-colors hover:text-foreground", selfFocusRingClass),
    page: "font-normal text-foreground",
    separator: "[&>svg]:size-3.5",
    ellipsis: "flex size-5 items-center justify-center [&>svg]:size-4",
  },
});
