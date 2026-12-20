import { tabsListShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/tabs";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * The public recipe, exported from `@elmeragroup/fuse/tabs`.
 *
 * A horizontal list is at least the `md` control height, `--control-h-md`, tall. A vertical one
 * stays `h-fit`. The list's 4px track padding, which leaves room for a trigger's focus ring, and
 * its corner come from its inner-corner shell, which publishes the corner its triggers
 * round with. It is not `--control-px-*`. The recipe has no `size` axis.
 *
 * A horizontal list is as wide as its tabs, up to its container's width, and past that scrolls
 * sideways in its own box. Its tabs start at its start edge. It keeps the browser's scrollbar,
 * because the scrollbar is the only pointer path to a hidden tab without a sideways wheel. A
 * scrollbar that takes room, as on Windows or with a mouse on macOS, adds its height while the
 * list overflows, and the tabs keep theirs. Overscroll stays in the list, so a sideways swipe past
 * its end does not scroll the page or go back in history, except in a list its watch marks
 * `data-fits`, which passes a sideways wheel or swipe to the box that scrolls around it. A taller
 * list centers its tabs, and a horizontal `line` list sets them on its bottom edge, so the
 * underline of its active tab stays there. Size the track with `min-h-*`, not `h-*`, because a
 * fixed height leaves a scrollbar that takes room no space, and the scrollbar clips the tabs.
 *
 * Every arm that depends on the orientation reads the list's own `data-orientation`, so a list
 * nested in another orientation's panel keeps its own. A list with no `data-orientation` draws as
 * its Tabs root's orientation, and as a horizontal list outside a root. The width, overflow,
 * alignment and least height weigh nothing, so a consumer's class wins.
 *
 * A vertical list is at most the larger of 128px and half the root's width, so the panel beside it
 * keeps the rest, and its labels wrap.
 */
export const tabsListVariants = tv({
  base: [
    tabsListShellClass,
    // Base UI and the kit read tab offsets from the list to place their indicator, and Fuse's
    // `watchTabList` scrolls the selected tab into view. A sideways swipe past the end of a list
    // stays in it. A list the watch marks `data-fits` passes the swipe on, because Chromium holds
    // every scroll in a box that contains its overscroll, even one with nothing to scroll.
    "group/tabs-list relative inline-flex w-fit text-muted-foreground [:where(&:not([data-fits]))]:overscroll-x-contain",
    "not-tabs-list-horizontal:[:where(&)]:items-center data-[variant=line]:tabs-list-horizontal:[:where(&)]:items-end [:where(&:not([data-variant=line]))]:items-center",
    // The watch marks an overflowing list `data-has-overflow-x`, and `overflow-x: scroll` there
    // makes WebKit add a classic scrollbar's height in right-to-left text, where under `auto` the
    // list keeps its height and the scrollbar cuts off the top of its tabs.
    "data-horizontal:[:where(&)]:max-w-full data-horizontal:[:where(&:not([data-has-overflow-x]))]:overflow-x-auto data-horizontal:[:where(&[data-has-overflow-x])]:overflow-x-scroll",
    // A list with no `data-orientation`, such as a custom element drawn with this recipe, reads its
    // root's.
    "data-vertical:h-fit data-vertical:flex-col group-data-vertical/tabs:[&:not([data-orientation])]:h-fit group-data-vertical/tabs:[&:not([data-orientation])]:flex-col",
    "data-vertical:[:where(&)]:max-w-[max(50%,128px)] data-vertical:[:where(&)]:min-w-0 data-vertical:[:where(&)]:justify-center",
  ],
  variants: {
    variant: {
      default: "bg-muted",
      line: "gap-1 bg-transparent",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
