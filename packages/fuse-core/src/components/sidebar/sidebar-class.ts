import {
  sidebarGroupActionBoxClass,
  sidebarGroupLengthsClass,
  sidebarMenuActionBoxClass,
  sidebarMenuBadgeOffsetClass,
  sidebarRowBoxClass,
} from "@elmeragroup/fuse-core/components/sidebar/sidebar-variants";
/**
 * The class strings of Sidebar's parts without an axis. The desktop panel's parts are slots of
 * `sidebarPanelVariants`, and the mobile Sheet's stay in `sidebar.tsx`. They are package-private
 * and not on the `@elmeragroup/fuse/sidebar` facade.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import {
  sidebarMenuActionShellClass,
  sidebarRowShellClass,
  sidebarSectionShellClass,
} from "@elmeragroup/fuse-core/styles/inner-corner/sidebar";
import { nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * `Sidebar.Trigger`: the `icon-sm` ghost Button, with its hit area grown by 4px on each side.
 */
export const sidebarTriggerClass = cn("hit-area-1");

/**
 * `Sidebar.Rail`: a 16px hover strip on the panel's inner edge whose 2px middle line takes the
 * sidebar border on hover. Its cursor points the way a click moves the edge. In the collapsed
 * offcanvas panel it sits flush with the screen edge and takes the sidebar fill on hover.
 */
export const sidebarRailClass = cn(
  // oxlint-disable-next-line fuse/state-face -- the rail is an aria-hidden resize handle that is never disabled
  "md:flex visible absolute inset-y-0 z-20 hidden w-4 -translate-x-1/2 group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:start-1/2 after:w-[2px] after:transition-colors hover:after:bg-sidebar-border",
  "in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize",
  "[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
  // oxlint-disable-next-line fuse/state-face -- the rail is an aria-hidden resize handle that is never disabled
  "group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full hover:group-data-[collapsible=offcanvas]:bg-sidebar",
  "[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
  "[[data-side=right][data-collapsible=offcanvas]_&]:-left-2"
);

/**
 * `Sidebar.Inset`: the main column on the background fill. Beside an `inset` panel, from `md:`,
 * it becomes a rounded, shadowed card 8px from the page edges, and 8px from the collapsed panel.
 */
export const sidebarInsetClass = cn(
  "md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-sm relative flex w-full flex-1 flex-col bg-background",
  "md:peer-[[data-variant=inset][data-state=expanded][data-side=left]]:ml-0 md:peer-[[data-variant=inset][data-state=expanded][data-side=right]]:mr-0"
);

/** `Sidebar.Input`: the Input field box at the row height, full width, on the background fill. */
export const sidebarInputClass = cn("h-(--row-h) w-full bg-background shadow-none");

/**
 * `Sidebar.Header` and `Sidebar.Footer`: a padded column of rows 8px apart. In a floating
 * Sidebar the shell publishes `--inner-corner` for its rows.
 */
export const sidebarSectionClass = cn(sidebarSectionShellClass, "flex flex-col gap-2");

/**
 * `Sidebar.Separator`: the hairline in the sidebar border color, inset 8px from each side. The
 * width carries `separatorClass`'s `data-horizontal:` modifier, so tailwind-merge drops that
 * `w-full`, which would otherwise outrank a bare `w-auto` and push the hairline 8px past the end.
 */
export const sidebarSeparatorClass = cn("mx-2 mark-fill-sidebar-border data-horizontal:w-auto");

/**
 * `Sidebar.Content`: the column between header and footer that takes the remaining height and
 * scrolls without a scrollbar. The collapsed icon rail clips it instead.
 */
export const sidebarContentClass = cn(
  "no-scrollbar flex min-h-0 flex-1 flex-col gap-0 overflow-auto group-data-[collapsible=icon]:overflow-hidden"
);

/**
 * `Sidebar.Group`: a padded full-width column, positioned for its group action. It is the
 * `group/sidebar-group` its label reads to stop before the action. In a floating Sidebar the shell
 * publishes `--inner-corner` for its rows.
 */
export const sidebarGroupClass = cn(
  sidebarSectionShellClass,
  "group/sidebar-group relative flex w-full min-w-0 flex-col"
);

/** `Sidebar.GroupContent`: a full-width wrapper in small text. */
export const sidebarGroupContentClass = cn("text-sm w-full");

/** `Sidebar.Menu`: a full-width column of rows with no gap. */
export const sidebarMenuClass = cn("flex w-full min-w-0 flex-col gap-0");

/**
 * `Sidebar.MenuItem`: the `group/menu-item` row holder its action and badge position against. An
 * item that holds a `Sidebar.MenuBadge` as a direct child sets `--menu-badge-reserve`, the length
 * its menu button pads its end by for the badge. The length is the consumer's
 * `--menu-badge-room` when the item sets one, and otherwise the badge's width, which core's
 * `watchMenuBadgeRoom` writes to `--menu-badge-width` once the badge is in the page. Before that,
 * as in the server's HTML, it is `--spacing(12)`, the badge's cap, so a label stops before the
 * widest badge. A label that fits beside the measured badge but not beside the cap truncates until
 * the watch runs. Each other item resets the reserve, so a nested row does not take its parent's.
 * Every item resets `--menu-badge-room`, so an item takes no room from an ancestor's. Each arm
 * weighs nothing, so a `--menu-badge-room` the consumer sets on the item wins.
 */
export const sidebarMenuItemClass = cn(
  "group/menu-item relative [:where(&)]:[--menu-badge-room:initial] [:where(&:has(>[data-slot=sidebar-menu-badge]))]:[--menu-badge-reserve:var(--menu-badge-room,var(--menu-badge-width,--spacing(12)))] [:where(&:not(:has(>[data-slot=sidebar-menu-badge])))]:[--menu-badge-reserve:initial]"
);

/**
 * `Sidebar.MenuSkeleton`: a loading row in the default menu row's box. Its text bar's width
 * cycles five values from 50% to 90% by the row's position among its siblings.
 */
export const sidebarMenuSkeletonClass = cn(
  sidebarRowBoxClass,
  "flex items-center gap-2 rounded-md [--skeleton-width:70%] [:nth-child(5n)>&]:[--skeleton-width:55%] [:nth-child(5n+1)>&]:[--skeleton-width:50%] [:nth-child(5n+2)>&]:[--skeleton-width:90%] [:nth-child(5n+3)>&]:[--skeleton-width:65%] [:nth-child(5n+4)>&]:[--skeleton-width:80%]"
);

/** The menu skeleton's 16px icon square. */
export const sidebarMenuSkeletonIconClass = cn("size-4 rounded-md");

/** The menu skeleton's 16px text bar, capped at the row's `--skeleton-width`. */
export const sidebarMenuSkeletonTextClass = cn("h-4 max-w-(--skeleton-width) flex-1");

/**
 * `Sidebar.MenuSub`: the nested list, indented under its parent row's icon behind a border line on
 * its start side. Its inline margins move it 1px toward its end side, which centers the line under
 * the icon, and its inline padding moves its rows 1px back, so they keep their place. Both follow its
 * own direction, as the border does. It hides in the collapsed icon rail.
 */
export const sidebarMenuSubClass = cn(
  "ms-[calc(--spacing(3.5)+1px)] me-[calc(--spacing(3.5)-1px)] flex min-w-0 flex-col gap-1 border-s border-sidebar-border py-0.5 ps-[calc(--spacing(2.5)-1px)] pe-[calc(--spacing(2.5)+1px)] group-data-[collapsible=icon]:hidden"
);

/** `Sidebar.MenuSubItem`: the `group/menu-sub-item` holder of a sub row. */
export const sidebarMenuSubItemClass = cn("group/menu-sub-item relative");

/**
 * `Sidebar.Icon`: centers a 20px brand mark, full width in the collapsed icon rail.
 */
export const sidebarIconClass = cn(
  "flex items-center justify-center group-data-[collapsible=icon]:w-full [&_svg]:size-5 [&_svg]:shrink-0"
);

/**
 * The display a group label and a menu badge share. A part of text alone is a block whose text
 * truncates to one line, and a part with element children is a flex row. Each arm weighs nothing,
 * so a consumer's plain class, such as `hidden`, wins.
 */
const sidebarTextOrRowClass = cn(
  "[:where(&:has(>*))]:flex [:where(&:not(:has(>*)))]:block [:where(&:not(:has(>*)))]:truncate"
);

/**
 * A group label with element children clips them at its sides only, so a child's focus ring above
 * and below stays whole. The clip is a `clip-path` because WebKit's `overflow-x: clip` clips both
 * axes on a rounded box. It leaves 4px past the label's sides for the label's own focus ring and
 * forced-colors outline.
 */
const sidebarLabelSideClipClass = cn("[:where(&:has(>*))]:[clip-path:inset(-100vmax_-4px)]");

/** A menu badge with element children clips them at its sides, as the group label does. */
const sidebarBadgeSideClipClass = cn("[:where(&:has(>*))]:[clip-path:inset(-100vmax_0)]");

/**
 * `Sidebar.GroupLabel`: a `--group-label-h` row of muted small text at the row inset, rounded as a
 * menu row. A label of text alone is a block whose text truncates to one line, as a menu row's
 * does. A label with element children is a flex row that truncates each `span` child and clips at
 * its sides only, so a focusable child's ring stays whole. Bare text beside an element wraps
 * instead and can pass the label's height. In a group that holds a `Sidebar.GroupAction` at any
 * depth, such as inside a dropdown menu's trigger wrapper, the label's end margin is
 * `--group-action-size` plus `--spacing(3)`, so its box and text stop before the action. Its
 * display, side clip, truncation and line height weigh nothing, so a consumer's class, such as
 * `hidden`, wins. In the collapsed icon rail it fades out and pulls the group's rows up by its own
 * height. There it takes no presses, so it does not cover the previous group's last row.
 */
export const sidebarGroupLabelClass = cn(
  sidebarRowShellClass,
  sidebarGroupLengthsClass,
  "text-xs font-medium h-(--group-label-h) shrink-0 items-center px-(--row-px) text-start text-sidebar-foreground/70 transition-opacity duration-200 ease-linear group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:-mt-(--group-label-h) group-data-[collapsible=icon]:opacity-0 [&>span]:min-w-0 [&>span]:truncate [&>svg]:size-4 [&>svg]:shrink-0",
  // `leading-8` is `--group-label-h` from a 12px root up, a length the Figma kit reads, where the
  // variable's `max()` is not.
  sidebarTextOrRowClass,
  sidebarLabelSideClipClass,
  "[:where(&:not(:has(>*)))]:leading-8",
  "group-has-data-[slot=sidebar-group-action]/sidebar-group:me-[calc(var(--group-action-size)+(--spacing(3)))]",
  selfFocusRingClass
);

/**
 * `Sidebar.MenuBadge`: a `--spacing(5)` count at the end of its menu item, centered on the menu
 * button's row. In an item with a `Sidebar.MenuAction`, it sits before the action, whether or not
 * a `showOnHover` action shows, so the action never moves it. The menu button reserves the badge's
 * own width beside it. A badge is at most 3rem wide, enough for a count such as "1,284" or "10000"
 * in its type, and clips what is wider on one line. A badge of text alone is a block, so a longer
 * count ends in an ellipsis. A badge with element children, such as a `Badge`, is a flex row that
 * clips at its sides only, so a child's border above and below stays whole. A `--menu-badge-room`
 * set on the `Sidebar.MenuItem` replaces both lengths: the menu button pads its end by it, and the
 * badge is at most that wide. The badge takes the accent text while the menu button beside it is
 * hovered or active, and hides in the collapsed icon rail.
 */
export const sidebarMenuBadgeClass = cn(
  sidebarMenuBadgeOffsetClass,
  "text-xs font-medium pointer-events-none absolute end-1 h-5 min-w-5 items-center justify-center rounded-md px-1 text-sidebar-foreground tabular-nums select-none group-data-[collapsible=icon]:hidden peer-hover/menu-button:text-sidebar-accent-foreground peer-data-active/menu-button:text-sidebar-accent-foreground",
  "max-w-[var(--menu-badge-room,--spacing(12))] whitespace-nowrap",
  sidebarTextOrRowClass,
  sidebarBadgeSideClipClass,
  "[:where(&:not(:has(>*)))]:text-center [:where(&:not(:has(>*)))]:leading-5",
  "group-has-data-[slot=sidebar-menu-action]/menu-item:end-[calc(var(--menu-action-size)+(--spacing(1)))]",
  // The badge is a sibling of the active row, outside its forced highlight, so forced colors
  // would paint a Canvas backplate behind its count on the row's Highlight fill. On an enabled
  // active row it opts out and draws the count in HighlightText, a child that sets its own color
  // included. A filled child, such as a secondary Badge, drops its background and shadow, apart
  // from a mark-fill mark, and keeps its shape as a HighlightText border, as the forced-highlight
  // utility does. A mark-fill mark, such as an unread dot, fills with HighlightText through
  // `--mark-fill-forced`. A disabled active row has no fill,
  // so there the badge keeps the usual forced colors.
  "forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:text-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:forced-color-adjust-none forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:[--mark-fill-forced:HighlightText] forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:border-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:text-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:[box-shadow:none]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:not-[[class*=mark-fill-]]:bg-transparent!"
);

/**
 * `Sidebar.GroupAction`: a square at the end of the group label, hidden in the collapsed icon
 * rail.
 */
export const sidebarGroupActionClass = cn(
  sidebarGroupActionBoxClass,
  "absolute end-3 flex items-center justify-center rounded-md p-0 text-sidebar-foreground transition-transform group-data-[collapsible=icon]:hidden enabled-hover:bg-sidebar-accent enabled-hover:text-sidebar-accent-foreground [&>svg]:size-4 [&>svg]:shrink-0",
  selfFocusRingClass,
  nativeStateFaceClass
);

/**
 * `Sidebar.MenuAction`: a square at the end of its menu row, hidden in the collapsed icon rail.
 */
export const sidebarMenuActionClass = cn(
  sidebarMenuActionShellClass,
  sidebarMenuActionBoxClass,
  "absolute end-1 flex items-center justify-center p-0 text-sidebar-foreground transition-transform group-data-[collapsible=icon]:hidden peer-hover/menu-button:text-sidebar-accent-foreground enabled-hover:bg-sidebar-accent enabled-hover:text-sidebar-accent-foreground [&>svg]:size-4 [&>svg]:shrink-0",
  // The action is a sibling of the active row, outside its forced highlight. Forced
  // colors would draw its icon in CanvasText and its focus outline in Highlight, which
  // barely show on the row's Highlight fill, its hover fill in Canvas, and a Canvas
  // backplate behind text it holds. On an enabled active row it opts out of forced colors,
  // draws its content, a child that sets its own color included, and its focus outline in
  // HighlightText on no fill, and drops the focus ring's box-shadow, which would paint in
  // the theme's ring color. A filled child drops its background and shadow, apart from a
  // mark-fill mark, and keeps its shape as a HighlightText border, as the forced-highlight
  // utility does. A mark-fill mark, such as an unread dot, fills with HighlightText
  // through `--mark-fill-forced`. The outline sits inside the action's edge: a `sm` row
  // leaves 2px above and below the action, so an outline outside it would leave the row's
  // fill. A disabled active row has no fill, so there the action keeps the usual forced
  // colors.
  "forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:bg-transparent! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:text-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:[box-shadow:none]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:-outline-offset-2! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:outline-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:forced-color-adjust-none forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:[--mark-fill-forced:HighlightText] forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:border-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:text-[HighlightText]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:[box-shadow:none]! forced-colors:peer-data-active/menu-button:peer-not-disabled-state/menu-button:**:not-[[class*=mark-fill-]]:bg-transparent!",
  selfFocusRingClass,
  nativeStateFaceClass
);

/**
 * `Sidebar.MenuAction` with `showOnHover`: hidden from 768px up, on a device that can hover, until
 * its menu item is hovered or holds focus, or the action has `aria-expanded`. On a device whose
 * primary pointer cannot hover, such as a touch screen, it stays visible.
 */
export const sidebarMenuActionShowOnHoverClass = cn(
  "md:[@media(hover:hover)]:opacity-0 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 peer-data-active/menu-button:text-sidebar-accent-foreground aria-expanded:opacity-100"
);

/**
 * The mobile Sheet's panel: the mobile `--sidebar-width` on the sidebar fill, unpadded. The width
 * takes the Sheet's own `data-[side=…]:` variants, so tailwind-merge drops the Sheet's `w-full`,
 * which would otherwise outrank a bare width. Below 640px the panel is at most the viewport less
 * `--spacing(12)`, so a strip of the backdrop stays to tap where 18rem nears the viewport's width,
 * such as at 200% text on a phone. From 640px up the Sheet's own cap applies.
 */
export const sidebarMobileClass = cn(
  "max-w-[calc(100%-(--spacing(12)))] bg-sidebar p-0 text-sidebar-foreground data-[side=left]:w-(--sidebar-width) data-[side=right]:w-(--sidebar-width)"
);

/** The mobile Sheet's header, which holds its title and description for screen readers only. */
export const sidebarMobileHeaderClass = cn("sr-only");

/** The mobile Sheet's full-height column: the close row, then the rail's sections. */
export const sidebarMobileColumnClass = cn("flex h-full w-full flex-col");

/**
 * The mobile Sheet's close row. The close sits in a normal-flow row rather than absolute over the
 * content, so no section reserves an offset for it.
 */
export const sidebarMobileCloseRowClass = cn("flex shrink-0 justify-end p-2");

/** The mobile Sheet's body under the close row, which holds the rail's sections. */
export const sidebarMobileBodyClass = cn("flex min-h-0 w-full flex-1 flex-col");
