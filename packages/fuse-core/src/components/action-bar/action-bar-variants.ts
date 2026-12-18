import { actionBarLayer } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { toolbarVariants } from "@elmeragroup/fuse-core/components/toolbar/toolbar-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

const toolbar = toolbarVariants();

/**
 * The recipe for ActionBar. This recipe is package-private.
 *
 * - `positioner` spans the bottom of the nearest positioned ancestor, `--action-bar-offset` up from
 *   its bottom edge and 16px in from each side, and centers the bar in it. `--action-bar-offset`
 *   is Root's `offset`. It lets the pointer through to the content beside the bar, and it is
 *   the `action-bar` query container that `buttonLabel` reads, since the bar itself shrinks to its
 *   items. Its layer is `actionBarLayer`, above the content's sticky headers and scrollbars and
 *   below the overlay layer, so a menu or dialog the bar opens covers it.
 * - `root` is Toolbar's bar, raised with `shadow-lg`. It rises 6px and fades in on
 *   `data-starting-style` and falls back on `data-ending-style`, in one 150ms ease-out
 *   transition of opacity and translate. Under reduced motion it only fades, because the
 *   translate and its transition sit under `motion-safe:`. Like Toolbar's bar, it wraps its items
 *   onto more rows when they do not fit on one, and it grows upward from the offset.
 * - `count` is the selection count, kept on one line in tabular figures so the bar does not
 *   reflow as the count changes.
 * - `buttonLabel` is a button's words, visually hidden while the positioner is narrower than
 *   28rem, so a narrow bar keeps its icons and each button keeps its accessible name.
 * - `separator` is Toolbar's separator.
 */
export const actionBarVariants = tv({
  slots: {
    positioner: cn(
      "@container/action-bar pointer-events-none absolute inset-x-0 bottom-(--action-bar-offset) flex justify-center px-4",
      actionBarLayer
    ),
    root: cn(
      toolbar.root(),
      "shadow-lg ease-out pointer-events-auto opacity-100 transition-opacity duration-150",
      "data-ending-style:opacity-0 data-starting-style:opacity-0",
      // The movement runs only under `motion-safe`, as the central reduced-motion rule asks. That
      // rule drops only `translate` from the transition, so a translated end state would still jump.
      "motion-safe:transition-[opacity,translate] motion-safe:data-ending-style:translate-y-1.5 motion-safe:data-starting-style:translate-y-1.5"
    ),
    count: "text-xs font-medium px-2 whitespace-nowrap tabular-nums",
    buttonLabel: "@max-md/action-bar:sr-only",
    separator: toolbar.separator(),
  },
});
