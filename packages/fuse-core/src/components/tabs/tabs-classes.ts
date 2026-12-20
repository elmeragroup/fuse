/**
 * The class strings of the Tabs parts that have no axis: the root, a trigger and a panel. Both
 * renderers draw them. The list's recipe is `tabsListVariants` in `./tabs-variants`.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { controlMd } from "@elmeragroup/fuse-core/styles/control-size-md";
import { tabsTriggerShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/tabs";
import { dataStateFaceClass, nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * The root: the list above the panels, or beside them when vertical, 8px apart. Its least width is
 * zero, so as a flex row's item, or a grid item in a `1fr` track, it stays inside its room and a
 * horizontal list wider than that scrolls. The least width weighs nothing, so a consumer's `min-w-*`
 * wins. A flex row's item or grid item that wraps the root, such as a Card, keeps its own automatic
 * least width and needs its own `min-w-0`.
 */
export const tabsRootClass = cn("group/tabs flex gap-2 data-horizontal:flex-col [:where(&)]:min-w-0");

/**
 * One tab. An inactive tab reads `--muted-foreground`, the text role held to 4.5:1 on `muted` and
 * on every surface a line list sits on. Hover and the active tab read the foreground. The default
 * list fills the active tab, and the line list underlines it. A vertical tab draws that line on its
 * end side, toward the panel, so right to left it is on the left.
 *
 * A horizontal tab keeps its label on one line, and its list scrolls. A vertical tab fills its
 * list's width, aligns its label to the start and wraps it, inside an ancestor that sets
 * `white-space: nowrap` too, and breaks a word longer than the list anywhere, so the list can
 * shrink beside the panel. Its width, alignment, wrapping and underline read the tab's own
 * `data-orientation`, so a tab in a list nested in another orientation's panel keeps its own. The
 * alignment and wrapping weigh nothing, so a consumer's alignment or `whitespace-*` class wins, and
 * a vertical tab carries no `whitespace-nowrap` class for a host's rule to match. In forced colors, a `line` tab draws its
 * focus outline at no offset, inside the 3px its list pads, which clips what reaches past it.
 */
export const tabsTriggerClass = cn(
  controlMd.gap(),
  controlMd.inset(),
  controlMd.iconEdge(),
  controlMd.type(),
  "font-medium ease-out group-data-[variant=default]/tabs-list:data-active:shadow-sm relative inline-flex flex-1 items-center border border-transparent text-muted-foreground transition-[color,background-color,border-color,box-shadow] duration-150 group-data-[variant=line]/tabs-list:forced-colors:focus-visible:outline-offset-0 group-data-[variant=line]/tabs-list:data-active:shadow-none data-vertical:w-full enabled-hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-horizontal:[:where(&)]:justify-center data-horizontal:[:where(&)]:whitespace-nowrap data-vertical:[:where(&)]:justify-start data-vertical:[:where(&)]:text-start data-vertical:[:where(&)]:wrap-anywhere data-vertical:[:where(&)]:whitespace-normal",
  tabsTriggerShellClass,
  selfFocusRingClass,
  nativeStateFaceClass,
  dataStateFaceClass,
  "bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent",
  // oxlint-disable-next-line fuse/forced-state-arm -- The line list resets this fill and shows its underline, so the companion carries the default variant's scope.
  "data-active:bg-card data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:forced-highlight group-data-[variant=default]/tabs-list:data-active:text-card-foreground",
  "after:absolute after:mark-fill-foreground after:opacity-0 after:transition-opacity group-data-[variant=line]/tabs-list:data-active:after:opacity-100 data-horizontal:after:inset-x-0 data-horizontal:after:bottom-[-5px] data-horizontal:after:h-0.5 data-vertical:after:inset-y-0 data-vertical:after:-end-1 data-vertical:after:w-0.5"
);

/**
 * The panel a tab shows. A closing panel hides on the render that closes it: Tabs have no exit
 * transition, and a panel kept for one painted frame would stack on the opening one. Beside a
 * vertical list it shrinks to the room the list leaves.
 */
export const tabsContentClass = cn("text-sm min-w-0 flex-1 data-ending-style:hidden", selfFocusRingClass);
