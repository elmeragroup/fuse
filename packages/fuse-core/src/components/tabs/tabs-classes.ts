/**
 * The class strings of the Tabs parts that have no axis: the root, a trigger and a panel. Both
 * renderers draw them. The list's recipe is `tabsListVariants` in `./tabs-variants`.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { controlMd } from "@elmeragroup/fuse-core/styles/control-size-md";
import { tabsTriggerShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/tabs";
import { dataStateFaceClass, nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/** The root: the list above the panels, or beside them when vertical, 8px apart. */
export const tabsRootClass = cn("group/tabs flex gap-2 data-horizontal:flex-col");

/**
 * One tab. An inactive tab reads `--muted-foreground`, the text role held to 4.5:1 on `muted` and
 * on every surface a line list sits on. Hover and the active tab read the foreground. The default
 * list fills the active tab, and the line list underlines it.
 */
export const tabsTriggerClass = cn(
  controlMd.gap(),
  controlMd.inset(),
  controlMd.iconEdge(),
  controlMd.type(),
  "font-medium ease-out group-data-[variant=default]/tabs-list:data-active:shadow-sm relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center border border-transparent whitespace-nowrap text-muted-foreground transition-[color,background-color,border-color,box-shadow] duration-150 group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start group-data-[variant=line]/tabs-list:data-active:shadow-none enabled-hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  tabsTriggerShellClass,
  selfFocusRingClass,
  nativeStateFaceClass,
  dataStateFaceClass,
  "bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent",
  // oxlint-disable-next-line fuse/forced-state-arm -- The line list resets this fill and shows its underline, so the companion carries the default variant's scope.
  "data-active:bg-card data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:forced-highlight group-data-[variant=default]/tabs-list:data-active:text-card-foreground",
  "after:absolute after:mark-fill-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100"
);

/**
 * The panel a tab shows. A closing panel hides on the render that closes it: Tabs have no exit
 * transition, and a panel kept for one painted frame would stack on the opening one.
 */
export const tabsContentClass = cn("text-sm flex-1 data-ending-style:hidden", selfFocusRingClass);
