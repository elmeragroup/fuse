/**
 * Fuse's Sidebar for Effect UI: a collapsible app rail with groups, menus and submenus, a hover
 * rail, ⌘B or Ctrl+B, and a Sheet below 768px, drawn from Fuse's sidebar recipes and strings.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the kit's style. The consumer's model owns `open`, the
 *   desktop rail's state, and `openMobile`, the phone Sheet's. `Toggled` and `ToggledMobile` ask
 *   for a new value, with the reason, and the consumer stores it. Which row is current is the
 *   consumer's too: `menuButton` takes `active`. A headless instance follows the viewport, hears
 *   the shortcut and writes the cookie. The view gets parts that take the consumer's builders, and
 *   `root` and `menuSkeleton`, which draw markup of their own, as React Fuse's do.
 * - Parts: React Fuse's parts under camel-case names, `provider` for `Sidebar.Provider`, each with
 *   the `data-slot` React Fuse writes: `sidebar-wrapper`, `sidebar`, `sidebar-gap`,
 *   `sidebar-container`, `sidebar-inner`, `sidebar-trigger`, `sidebar-rail`, `sidebar-inset`,
 *   `sidebar-input`, `sidebar-header`, `sidebar-footer`, `sidebar-separator`, `sidebar-content`,
 *   `sidebar-group`, `sidebar-group-label`, `sidebar-group-action`, `sidebar-group-content`,
 *   `sidebar-menu`, `sidebar-menu-item`, `sidebar-menu-button`, `sidebar-menu-action`,
 *   `sidebar-menu-badge`, `sidebar-menu-skeleton`, `sidebar-menu-sub`, `sidebar-menu-sub-item`,
 *   `sidebar-menu-sub-button` and `sidebar-icon`. The recipes select siblings, so draw a row's
 *   `menuButton` before its `menuAction` and `menuBadge` in one `menuItem`, the button and the
 *   badge as its direct children, and `root` before `inset` in the `provider`.
 * - Desktop rail: `root` writes `data-state`, `data-collapsible`, `data-variant` and `data-side`,
 *   as React Fuse's does, and the collapsed offcanvas rail is `visibility: hidden`, so its
 *   controls leave the tab order. `collapsible: "none"` draws a static column that keeps those
 *   attributes.
 * - Below 768px: `root` draws Fuse's Sheet on the kit's Drawer, titled and described for screen
 *   readers, with a close button in a row above the rail's sections. The Sheet's dismissals emit
 *   `ToggledMobile` with the kit Drawer's reason. The Sheet sits in the top layer as Fuse's Sheet
 *   does, so the page outside is inert while it is open.
 * - Focus: the rail's rows stay in the tab order, the icon rail's included, and the collapsed
 *   offcanvas rail's leave it. The phone Sheet takes focus on open and returns it to the trigger
 *   on close, as Sheet does. The rail strip is out of the tab order, a pointer affordance only.
 * - Forms: the trigger and the rail strip are `type="button"` and submit nothing, unless the
 *   consumer gives the trigger a `type`, on its `h.button` or in its `props`, which also take
 *   `disabled` and `focusableWhenDisabled`, as Fuse's Button does. A disabled trigger toggles
 *   nothing, focusable or not. Rows and actions are the consumer's `h.button` or `h.a`, so their
 *   `type` is the consumer's, as in React Fuse. `input` takes the consumer's `h.input`, so
 *   its `name` and value belong to the consumer's form.
 * - Shortcut: ⌘B on Apple platforms and Ctrl+B elsewhere, unless another handler canceled it,
 *   an input method is composing, or the press is typed into a text field, as core's
 *   `isSidebarShortcut` reads them for both renderers, so a press in a `<select>` toggles. Holding
 *   the keys toggles once. A page Sidebar hears it on the window, and a `bounds: "container"` one on
 *   its wrapper only, so a page Sidebar around it keeps the shortcut everywhere else. Both listen to
 *   the native keydown, because the kit's key payload counts a `<select>` as typed. The trigger names
 *   both in `aria-keyshortcuts`.
 * - Cookie: a page Sidebar writes `sidebar:state` with a seven-day `max-age` on each change of
 *   `open`. A contained one writes none.
 * - Collapsed-rail tooltip: `tooltip` draws Fuse's Tooltip on a row's trigger, to the right, and
 *   keeps it disabled while the rail is expanded or below 768px, so the row and its focus survive
 *   the toggle. Only the collapsed rail's tooltip describes its row. The consumer's model holds the
 *   key of the row whose tooltip shows, as `props.tooltip`, and `ToggledTooltip` asks for it. When
 *   the rail expands, turns into the Sheet or turns back from it, an open tooltip asks to close, as
 *   React Fuse's disabled tooltip closes.
 * - Badge room: a `menuButton` reserves the width of the `menuBadge` beside it, which core's
 *   `watchMenuBadgeRoom` writes on the `menuItem` once the badge is in the page, as in React Fuse.
 *   Before that, as in the server's HTML, it reserves the badge's 3rem cap, so a label that fits
 *   beside the measured badge but not beside the cap truncates until the badge is measured. A
 *   `--menu-badge-room` set on the `menuItem` replaces both lengths, before and after measuring.
 * - Disabled rows: a `menuButton` or `menuSubButton` marked `aria-disabled="true"` dims, and a
 *   click or Enter neither follows its link nor sends the consumer's click message, as in React
 *   Fuse. Its tooltip still opens.
 * - Strings: the trigger's and the rail's name and the Sheet's title and description come from
 *   `labels`, else the `sidebar` strings in `locale`, else in the nearest `LocaleProvider`'s
 *   locale, else in `en-US`.
 *
 * **Decided differences from React Fuse**
 *
 * - No `useSidebar`, `defaultOpen`, `onOpenChange` or `onOpenMobileChange`: the parts carry
 *   `open`, `openMobile`, `mobile` and `state`, the consumer's model owns both open states, and
 *   `Toggled` and `ToggledMobile` stand for the callbacks. React Fuse's composition of updaters
 *   within one event has no counterpart, because each request reads the props it was drawn with.
 * - The cookie follows the `open` the consumer stores. React Fuse writes the requested value, even
 *   one a controlling parent rejects.
 * - A Sidebar in a SkeletonReveal's ghost or leaving content hears no shortcut and writes no
 *   cookie, so the copy on screen answers alone. React Fuse's Sidebar listens wherever it mounts.
 * - The trigger's and the rail's own click handlers run after the toggle, as kit parts order them.
 *   React Fuse runs the caller's `onClick` first.
 * - `root` takes its sections as children with a `class` for the rail container, as Sheet's
 *   `panel` does, where React Fuse's `Sidebar.Root` spreads element props.
 * - `input` styles the consumer's `h.input` with Input's look, without the kit's Input, so the
 *   consumer wires its value.
 * - The server and the first browser frame draw the desktop rail, and the viewport's media query
 *   then swaps in the Sheet below 768px. React Fuse's server render does the same, but a
 *   client-only React render reads the media query at once.
 * - Below 768px the Sheet sits in a `display: contents` holder in the wrapper's row, because a view
 *   draws one node and the closed Sheet draws none. React Fuse's Sheet renders nothing in place.
 * - The collapsed rail's open tooltip is one row's key in `props.tooltip`, not an open state per
 *   tooltip, so the Sidebar can ask to close it when the rail expands.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import type { ButtonElement, ButtonProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";
import { sidebarStrings } from "@elmeragroup/fuse-core/components/sidebar/intl/index";
import {
  sidebarContentClass,
  sidebarGroupActionClass,
  sidebarGroupClass,
  sidebarGroupContentClass,
  sidebarGroupLabelClass,
  sidebarIconClass,
  sidebarInputClass,
  sidebarInsetClass,
  sidebarMenuActionClass,
  sidebarMenuActionShowOnHoverClass,
  sidebarMenuBadgeClass,
  sidebarMenuClass,
  sidebarMenuItemClass,
  sidebarMenuSkeletonClass,
  sidebarMenuSkeletonIconClass,
  sidebarMenuSkeletonTextClass,
  sidebarMenuSubClass,
  sidebarMenuSubItemClass,
  sidebarMobileBodyClass,
  sidebarMobileClass,
  sidebarMobileCloseRowClass,
  sidebarMobileColumnClass,
  sidebarMobileHeaderClass,
  sidebarRailClass,
  sidebarSectionClass,
  sidebarSeparatorClass,
  sidebarTriggerClass,
} from "@elmeragroup/fuse-core/components/sidebar/sidebar-class";
import {
  sidebarMenuButtonVariants,
  sidebarMenuSubButtonVariants,
  sidebarPanelVariants,
  sidebarWrapperVariants,
} from "@elmeragroup/fuse-core/components/sidebar/sidebar-variants";
import {
  SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_ICON,
  SIDEBAR_WIDTH_MOBILE,
} from "@elmeragroup/fuse-core/components/sidebar/sidebar-width";
import { SidebarSimple } from "@elmeragroup/fuse-core/icons/phosphor/sidebar-simple";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { ButtonVariant } from "./button";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { cornerCloseButton } from "./internal/overlay-close";
import { phosphorIcon } from "./internal/phosphor-icon";
import { SidebarState } from "./internal/sidebar-state";
import type { SidebarBounds, SidebarEvents, SidebarProps } from "./internal/sidebar-state";
import { guardAriaDisabled, styled } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";
import { Separator } from "./separator";
import { Sheet } from "./sheet";
import { Skeleton } from "./skeleton";
import { Tooltip } from "./tooltip";
import type { TooltipParts } from "./tooltip";

export { SidebarBounds, SidebarEvents, SidebarProps, SidebarToggleReason } from "./internal/sidebar-state";
export {
  SIDEBAR_COOKIE_MAX_AGE,
  SIDEBAR_COOKIE_NAME,
  SIDEBAR_KEYBOARD_SHORTCUT,
} from "@elmeragroup/fuse-core/dom/sidebar-shortcut";

const LocaleReader = makeLocaleReader("Sidebar");
export { SIDEBAR_WIDTH, SIDEBAR_WIDTH_ICON, SIDEBAR_WIDTH_MOBILE };

const sidebarSimple = phosphorIcon(SidebarSimple);

/** The trigger's and the rail's name and the phone Sheet's screen reader title and description. */
export type SidebarLabels = {
  readonly toggle: string;
  readonly title: string;
  readonly description: string;
};

/** How the rail is drawn: its edge, its style and how it collapses. */
export type SidebarRootOptions = {
  /**
   * The edge the rail sits on, `left` when left out, written as `data-side`. For `right`, keep
   * `root` before `inset` and give the `provider` the class `flex-row-reverse`.
   */
  readonly side?: "left" | "right" | undefined;
  /**
   * The rail style, `sidebar` when left out. `sidebar` sits flush with the edge behind a border,
   * `floating` pads the rail and rounds and shadows its surface, and `inset` pads the rail and
   * draws the `inset` beside it as a card.
   */
  readonly variant?: "sidebar" | "floating" | "inset" | undefined;
  /**
   * How the rail collapses, `offcanvas` when left out. `offcanvas` slides it off the edge, `icon`
   * narrows it to `--sidebar-width-icon` with only the icons showing, and `none` keeps it open.
   */
  readonly collapsible?: "offcanvas" | "icon" | "none" | undefined;
  /** Classes for the rail container, or for the Sheet's panel below 768px. */
  readonly class?: string | undefined;
  /** The text direction of the phone Sheet, such as `rtl`. */
  readonly dir?: string | undefined;
};

/** What `menuButton` takes besides the consumer's builder. */
export type SidebarMenuButtonOptions = {
  /** Whether the row is the current one: it gets `data-active` and the accent fill. Set `aria-current` on its link yourself. */
  readonly active?: boolean | undefined;
  /** The row style, `default` when left out. `outline` adds a fill and a 1px ring. */
  readonly variant?: "default" | "outline" | undefined;
  /** The row height, `default` when left out: the density's row, `sm` 28px with smaller type, `lg` 48px. */
  readonly size?: "default" | "sm" | "lg" | undefined;
};

/** What `menuSubButton` takes besides the consumer's builder. */
export type SidebarMenuSubButtonOptions = {
  /** Whether the row is the current one: it gets `data-active` and the accent fill. */
  readonly active?: boolean | undefined;
  /** The row size, `md` when left out: the md control height, or `sm`. */
  readonly size?: "sm" | "md" | undefined;
};

/** What `trigger` takes: the consumer's `h.button`, its style and its name. */
export type SidebarTriggerOptions<Msg, R> = {
  /** The consumer's `h.button`. `h.button` when left out. */
  readonly element?: ButtonElement<Msg, R> | undefined;
  /** The button style, `ghost` when left out. */
  readonly variant?: ButtonVariant | undefined;
  /**
   * The kit Button's props: `disabled`, `focusableWhenDisabled` and `type`, which is `"button"` when
   * left out, so the trigger submits no form. A `disabled` or `type` written on `element` counts
   * too, and these props win over it.
   */
  readonly props?: ButtonProps | undefined;
  /** The button's name, which wins over `labels.toggle`. */
  readonly "aria-label"?: string | undefined;
};

/** Whether a `type` attribute names a button type. */
const isButtonType = (type: string | undefined): type is NonNullable<ButtonProps["type"]> =>
  type === "button" || type === "submit" || type === "reset";

/**
 * The `disabled` and `type` written on the consumer's builder, as the kit Button's props. Button
 * writes both attributes itself, from its props, so attributes left on the builder would drop.
 *
 * @param element - The consumer's `h.button`, if any.
 * @returns The props the builder's own attributes ask for.
 */
const nativeButtonProps = <Msg, R>(element: ButtonElement<Msg, R> | undefined): ButtonProps => {
  const attributes = element?.elementAttrs ?? {};
  const { disabled, type } = attributes;
  return { disabled: disabled === undefined ? undefined : true, type: isButtonType(type) ? type : undefined };
};

/**
 * What `tooltip` takes: the row's key, which `props.tooltip` names while its tooltip shows, and the
 * tooltip's text.
 */
export type SidebarTooltipOptions = {
  /** The row's key, unique among the rows. */
  readonly key: string;
  /** The tooltip's text, usually the row's label. */
  readonly label: string;
};

/**
 * What a `tooltip`'s item gets: `trigger`, which makes the row's button or link the tooltip's
 * trigger, and `content`, the popup, which goes in the same `menuItem` after the row.
 *
 * @template Msg - The message the view sends.
 */
export type SidebarTooltipParts<Msg> = {
  readonly trigger: TooltipParts<Msg>["trigger"];
  readonly content: TagBuilder<Msg, never, "div">;
};

type Part<Msg, T extends keyof HTMLElementTagNameMap> = <R = never>(
  element: TagBuilder<Msg, R, T>
) => TagBuilder<Msg, R, T>;

type RowTag = "button" | "a";

/**
 * The parts a Sidebar gives its `view`: its state, and the parts that draw React Fuse's.
 *
 * @template Msg - The message the view sends.
 */
export type SidebarParts<Msg> = {
  /** The desktop rail's state, from `open`. */
  readonly state: "expanded" | "collapsed";
  /** Whether the desktop rail is expanded. */
  readonly open: boolean;
  /** Whether the phone Sheet is open. */
  readonly openMobile: boolean;
  /** Whether the viewport is below 768px. `false` on the server and the first frame. */
  readonly mobile: boolean;
  /** The consumer's `h.div`, drawn as the wrapper around `root` and `inset`. */
  readonly provider: Part<Msg, "div">;
  /** The rail around `sections`: the desktop rail, the static column, or the phone Sheet. */
  readonly root: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: SidebarRootOptions,
    ...sections: C
  ) => View.Content<Msg, View.Requirements<C[number]>>;
  /** The ghost icon Button that toggles the Sidebar. */
  readonly trigger: <R = never>(options?: SidebarTriggerOptions<Msg, R>) => ButtonElement<Msg, R>;
  /** The consumer's `h.button`, drawn as the hover strip on the rail's inner edge that toggles it, for the pointer only. */
  readonly rail: Part<Msg, "button">;
  /** The consumer's `h.main`, or `h.div` in a layout that has its own `<main>`, drawn as the column beside the rail. */
  readonly inset: <R = never, T extends "main" | "div" = "main">(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.input`, drawn as a search field at the row height. */
  readonly input: <R = never>(element: VoidTagBuilder<Msg, R, "input">) => VoidTagBuilder<Msg, R, "input">;
  /** The consumer's `h.div`, drawn as the header. */
  readonly header: Part<Msg, "div">;
  /** The consumer's `h.div`, drawn as the footer. */
  readonly footer: Part<Msg, "div">;
  /** A hairline between two groups, Fuse's Separator, on the consumer's `h.div` when given. */
  readonly separator: <R = never>(element?: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the scrolling body between the header and footer. */
  readonly content: Part<Msg, "div">;
  /** The consumer's `h.div`, drawn as a group. */
  readonly group: Part<Msg, "div">;
  /**
   * The consumer's `h.div` or heading, drawn as a group's label. A long label of text alone
   * truncates to one line. Bare text beside an element, such as a chevron, wraps inside the label
   * instead and can pass the label's height, so put the text in a `span` to truncate it. Give a
   * short `span` beside that text, such as a count or an icon in a `span`, `shrink-0`. To truncate
   * the text of a collapsible group's trigger in the label, make the trigger
   * `flex w-full min-w-0 min-h-[max(--spacing(6),24px)] items-center`, put its text in a
   * `min-w-0 truncate` span and give its caret `ms-auto`. It hides in the icon rail.
   */
  readonly groupLabel: Part<Msg, "div">;
  /** The consumer's `h.button`, drawn at the end of a group's label. Give it an `aria-label`. */
  readonly groupAction: Part<Msg, "button">;
  /** The consumer's `h.div`, drawn as a group's body. */
  readonly groupContent: Part<Msg, "div">;
  /** The consumer's `h.ul`, drawn as a menu. */
  readonly menu: Part<Msg, "ul">;
  /**
   * The consumer's `h.li`, drawn as one menu entry. The `menuButton` reserves the width of a
   * `menuBadge` that is the item's direct child, and the badge's 3rem cap until the page measures
   * it. To give the badge a fixed room instead, such as one wider than its cap, set
   * `--menu-badge-room` on the item.
   */
  readonly menuItem: Part<Msg, "li">;
  /** The consumer's `h.button` or `h.a`, drawn as a menu row. */
  readonly menuButton: <R = never, T extends RowTag = "button">(
    element: TagBuilder<Msg, R, T>,
    options?: SidebarMenuButtonOptions
  ) => TagBuilder<Msg, R, T>;
  /**
   * The consumer's `h.button`, drawn at the end of a menu row. Give it an `aria-label`. With
   * `showOnHover` it hides from 768px up, on a device that can hover, until its item is hovered or
   * holds focus, or it has `aria-expanded`. On a device whose primary pointer cannot hover, such as
   * a touch screen, it stays visible.
   */
  readonly menuAction: <R = never>(
    element: TagBuilder<Msg, R, "button">,
    options?: { readonly showOnHover?: boolean | undefined }
  ) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.div`, drawn as a count at the end of a menu row, before the row's
   * `menuAction` when the row has one. Render it directly inside the `menuItem`, because the row
   * reserves room only for a badge that is the item's direct child. The row reserves the badge's
   * width once the page measures it, and the badge's 3rem cap before that, such as in the server's
   * HTML. The badge is at most 3rem wide and clips what is wider at its sides. A wider count of text
   * alone ends in an ellipsis, so pass a short count such as "99+". To widen the room, set
   * `--menu-badge-room` on the `menuItem`.
   */
  readonly menuBadge: Part<Msg, "div">;
  /** A placeholder row while items load, with a square icon placeholder when `showIcon` is set. */
  readonly menuSkeleton: (options?: {
    readonly showIcon?: boolean | undefined;
  }) => TagBuilder<Msg, never, "div">;
  /** The consumer's `h.ul`, drawn as a nested list, which hides in the icon rail. */
  readonly menuSub: Part<Msg, "ul">;
  /** The consumer's `h.li`, drawn as one submenu entry. */
  readonly menuSubItem: Part<Msg, "li">;
  /** The consumer's `h.a` or `h.button`, drawn as a submenu row. */
  readonly menuSubButton: <R = never, T extends RowTag = "a">(
    element: TagBuilder<Msg, R, T>,
    options?: SidebarMenuSubButtonOptions
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.div`, drawn as a box that centers a brand mark, full width in the icon rail. */
  readonly icon: Part<Msg, "div">;
  /** A row's collapsed-rail tooltip: Fuse's Tooltip, with `item` drawing the `menuItem` that holds its trigger. */
  readonly tooltip: <RV = never>(
    options: SidebarTooltipOptions,
    item: (tip: SidebarTooltipParts<Msg>) => View.Content<NoInfer<Msg>, RV>
  ) => View.Child<Msg, RV>;
};

/**
 * Options for `Sidebar`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 */
export type SidebarOptions<Msg, RV> = {
  /** The Sidebar's key among its siblings. */
  readonly key?: string | undefined;
  /**
   * `open`, `openMobile` and `tooltip` from the consumer's model, and `bounds`, `page` when left out. `page`
   * fills at least the viewport's height, fixes the desktop rail to the viewport, writes the
   * `sidebar:state` cookie and hears the shortcut on the whole window. `container` fills its
   * container's height, which the consumer defines, keeps the rail inside it, writes no cookie and
   * hears the shortcut from inside its wrapper only. The phone Sheet follows the viewport either way.
   */
  readonly props: SidebarProps;
  /**
   * The messages for `Toggled`, `ToggledMobile` and `ToggledTooltip`. Return `undefined` to ignore
   * one. Without `ToggledTooltip` no row's tooltip opens.
   */
  readonly onEmit: {
    readonly Toggled: (event: Extract<SidebarEvents, { readonly _tag: "Toggled" }>) => Msg | undefined;
    readonly ToggledMobile: (
      event: Extract<SidebarEvents, { readonly _tag: "ToggledMobile" }>
    ) => Msg | undefined;
    readonly ToggledTooltip?:
      | ((event: Extract<SidebarEvents, { readonly _tag: "ToggledTooltip" }>) => Msg | undefined)
      | undefined;
  };
  /** Text that wins over the locale's `sidebar` strings. */
  readonly labels?: Partial<SidebarLabels> | undefined;
  /** The locale of the Sidebar's strings, which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** Draws the Sidebar with the parts. */
  readonly view: (parts: SidebarParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

type StateParts = Parameters<Parameters<typeof SidebarState>[1]["view"]>[0];

/** Writes `--sidebar-width` and `--sidebar-width-icon` before the consumer's inline style. */
const wrapperStyle = (own: string | undefined): string =>
  `--sidebar-width: ${SIDEBAR_WIDTH}; --sidebar-width-icon: ${SIDEBAR_WIDTH_ICON};${own === undefined ? "" : ` ${own}`}`;

/** A row's `data-active`, present while it is the current one, as Base UI's state attribute is. */
const activeAttribute = (active: boolean | undefined): string | undefined =>
  active === true ? "" : undefined;

const draw = <Msg, RV>(
  h: Html.H<Msg>,
  options: SidebarOptions<Msg, RV>,
  locale: SupportedLocale
): View.Child<Msg, RV> => {
  const strings = new LocalizedStringFormatter(locale, sidebarStrings);
  const labels: SidebarLabels = {
    toggle: options.labels?.toggle ?? strings.format("toggle"),
    title: options.labels?.title ?? strings.format("title"),
    description: options.labels?.description ?? strings.format("description"),
  };
  const bounds: SidebarBounds = options.props.bounds ?? "page";
  return SidebarState(h, {
    key: options.key,
    props: options.props,
    onEmit: { ...options.onEmit, ToggledTooltip: options.onEmit.ToggledTooltip ?? (() => undefined) },
    view: (sidebar) => options.view(sidebarParts(h, sidebar, options, labels, bounds, locale)),
  });
};

const sidebarParts = <Msg, RV>(
  h: Html.H<Msg>,
  sidebar: StateParts,
  options: SidebarOptions<Msg, RV>,
  labels: SidebarLabels,
  bounds: SidebarBounds,
  locale: SupportedLocale
): SidebarParts<Msg> => {
  const { open, openMobile } = options.props;
  const state = open ? "expanded" : "collapsed";
  const collapsedRail = state === "collapsed" && !sidebar.mobile;
  const mobileSheet = <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    root: SidebarRootOptions,
    side: "left" | "right",
    sections: C
  ): View.Child<Msg, View.Requirements<C[number]>> =>
    Sheet<Msg, View.Requirements<C[number]>>(h, {
      key: "sidebar-sheet",
      side,
      locale,
      props: { open: openMobile },
      onEmit: {
        RequestedOpen: () => undefined,
        RequestedClose: ({ reason }) =>
          options.onEmit.ToggledMobile({ _tag: "ToggledMobile", open: false, reason }),
        Settled: () => undefined,
        Snapped: () => undefined,
      },
      // The view draws one node, and the closed Sheet's portal none, so a `display: contents`
      // holder keeps its place in the wrapper's row without a box.
      view: (sheet) =>
        h.div.class("contents").children(
          sheet.portal(h.div)?.children(
            sheet.backdrop(h.div),
            sheet.viewport(h.div).children(
              sheet
                .popup(
                  h.div
                    .attrs({
                      dir: root.dir,
                      style: `--sidebar-width: ${SIDEBAR_WIDTH_MOBILE};`,
                    })
                    .class(cn(sidebarMobileClass, root.class))
                    // Registered before the popup's own hook, so it runs after it and the rail's
                    // slot replaces `sheet-content`, as React Fuse's `data-slot` prop does.
                    .forward((node) => node.attrs({ "data-slot": "sidebar", "data-mobile": "true" }))
                )
                .children(
                  sheet.content(h.div).children(
                    sheet
                      .header(h.div.class(sidebarMobileHeaderClass))
                      .children(
                        sheet.title(h.h2).children(labels.title),
                        sheet.description(h.p).children(labels.description)
                      ),
                    h.div.class(sidebarMobileColumnClass).children(
                      h.div.class(sidebarMobileCloseRowClass).children(
                        cornerCloseButton(h, sheet.close, {
                          slot: "sheet-close",
                          key: "sidebar-close-label",
                          closeLabel: undefined,
                          locale,
                          class: "hit-area-1",
                        })
                      ),
                      h.div.class(sidebarMobileBodyClass).children(...sections)
                    )
                  )
                )
            )
          )
        ),
    });

  return {
    state,
    open,
    openMobile,
    mobile: sidebar.mobile,
    provider: (element) =>
      sidebar.wrapper(
        styled(element, sidebarWrapperVariants({ bounds }), { "data-slot": "sidebar-wrapper" }).forward(
          (node) => node.attr("style", wrapperStyle(node.elementAttrs.style))
        )
      ),
    root: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
      root: SidebarRootOptions,
      ...sections: C
    ) => {
      const side = root.side ?? "left";
      const variant = root.variant ?? "sidebar";
      const collapsible = root.collapsible ?? "offcanvas";
      const panel = sidebarPanelVariants({ variant, bounds });
      if (collapsible === "none")
        return h.div
          .attrs({ "data-slot": "sidebar", "data-state": state, "data-variant": variant, "data-side": side })
          .class(panel.staticRoot({ className: root.class }))
          .children(...sections);
      if (sidebar.mobile) return mobileSheet(root, side, sections);
      return h.div
        .attrs({
          "data-state": state,
          "data-collapsible": state === "collapsed" ? collapsible : "",
          "data-variant": variant,
          "data-side": side,
          "data-slot": "sidebar",
        })
        .class(panel.root())
        .children(
          h.div.attr("data-slot", "sidebar-gap").class(panel.gap()),
          h.div
            .attrs({ "data-slot": "sidebar-container", "data-side": side })
            .class(panel.container({ className: root.class }))
            .children(
              h.div
                .attr("data-slot", "sidebar-inner")
                .class(panel.inner())
                .children(...sections)
            )
        );
    },
    trigger: (trigger = {}) => {
      const props = { ...nativeButtonProps(trigger.element), ...trigger.props };
      const element = styled(trigger.element ?? h.button, sidebarTriggerClass, {
        "data-slot": "sidebar-trigger",
        "aria-label": trigger["aria-label"] ?? labels.toggle,
      }).forward((node) =>
        node
          .attr(
            "aria-keyshortcuts",
            // Both modifiers: the server cannot know the platform. The shortcut takes ⌘B on
            // Apple platforms and Ctrl+B elsewhere. The consumer's own value replaces them.
            node.elementAttrs["aria-keyshortcuts"] ?? "Meta+B Control+B"
          )
          .children(sidebarSimple(h), h.span.class("sr-only").children(labels.toggle))
      );
      return Button(h, {
        variant: trigger.variant ?? "ghost",
        size: "icon-sm",
        props,
        // Button cancels a disabled button's activation, but the click still reaches the part's own
        // handler while `focusableWhenDisabled` keeps it focusable, so a disabled trigger goes
        // without the part. The part adds only that handler.
        element: props.disabled === true ? element : sidebar.trigger(element),
      });
    },
    rail: (element) =>
      sidebar.rail(
        styled(element, sidebarRailClass, {
          type: "button",
          "data-slot": "sidebar-rail",
          "aria-hidden": "true",
          tabindex: "-1",
          title: labels.toggle,
        })
      ),
    inset: (element) => styled(element, sidebarInsetClass, { "data-slot": "sidebar-inset" }),
    input: (element) =>
      styled(element, cn(inputVariants(), sidebarInputClass), {
        "data-slot": "sidebar-input",
        "data-skeleton-part": "input",
      }),
    header: (element) => styled(element, sidebarSectionClass, { "data-slot": "sidebar-header" }),
    footer: (element) => styled(element, sidebarSectionClass, { "data-slot": "sidebar-footer" }),
    separator: <R = never>(element?: TagBuilder<Msg, R, "div">) => {
      const line: TagBuilder<Msg, R, "div"> = Separator<Msg, R>(h, element === undefined ? {} : { element });
      // Chained after Separator's own hook, so it runs first: the hairline merges this class
      // after its own, as React Fuse's `mergeClassName` does, and the part keeps its slot.
      return line.forward((node) =>
        node.attrs({
          "data-slot": "sidebar-separator",
          class: cn(sidebarSeparatorClass, node.elementAttrs.class),
        })
      );
    },
    content: (element) => styled(element, sidebarContentClass, { "data-slot": "sidebar-content" }),
    group: (element) => styled(element, sidebarGroupClass, { "data-slot": "sidebar-group" }),
    groupLabel: (element) => styled(element, sidebarGroupLabelClass, { "data-slot": "sidebar-group-label" }),
    groupAction: (element) =>
      styled(element, sidebarGroupActionClass, { "data-slot": "sidebar-group-action" }),
    groupContent: (element) =>
      styled(element, sidebarGroupContentClass, { "data-slot": "sidebar-group-content" }),
    menu: (element) => styled(element, sidebarMenuClass, { "data-slot": "sidebar-menu" }),
    menuItem: (element) => styled(element, sidebarMenuItemClass, { "data-slot": "sidebar-menu-item" }),
    menuButton: (element, row = {}) => {
      const variant = row.variant ?? "default";
      const size = row.size ?? "default";
      return guardAriaDisabled(
        styled(element, sidebarMenuButtonVariants({ variant, size }), {
          "data-slot": "sidebar-menu-button",
          "data-size": size,
        }).forward((node) => node.attr("data-active", activeAttribute(row.active)))
      );
    },
    menuAction: (element, action = {}) =>
      styled(
        element,
        cn(sidebarMenuActionClass, action.showOnHover === true && sidebarMenuActionShowOnHoverClass),
        { "data-slot": "sidebar-menu-action" }
      ),
    menuBadge: (element) =>
      sidebar.menuBadge(styled(element, sidebarMenuBadgeClass, { "data-slot": "sidebar-menu-badge" })),
    menuSkeleton: (skeleton = {}) =>
      h.div
        .attr("data-slot", "sidebar-menu-skeleton")
        .class(sidebarMenuSkeletonClass)
        .children(
          skeleton.showIcon === true
            ? Skeleton(h, {
                element: h.div
                  .class(sidebarMenuSkeletonIconClass)
                  .forward((node) => node.attr("data-slot", "sidebar-menu-skeleton-icon")),
              })
            : null,
          Skeleton(h, {
            element: h.div
              .class(sidebarMenuSkeletonTextClass)
              .forward((node) => node.attr("data-slot", "sidebar-menu-skeleton-text")),
          })
        ),
    menuSub: (element) => styled(element, sidebarMenuSubClass, { "data-slot": "sidebar-menu-sub" }),
    menuSubItem: (element) =>
      styled(element, sidebarMenuSubItemClass, { "data-slot": "sidebar-menu-sub-item" }),
    menuSubButton: (element, row = {}) => {
      const size = row.size ?? "md";
      return guardAriaDisabled(
        styled(element, sidebarMenuSubButtonVariants({ size }), {
          "data-slot": "sidebar-menu-sub-button",
          "data-size": size,
        }).forward((node) => node.attr("data-active", activeAttribute(row.active)))
      );
    },
    icon: (element) => styled(element, sidebarIconClass, { "data-slot": "sidebar-icon" }),
    tooltip: (tip, item) =>
      Tooltip(h, {
        key: tip.key,
        props: {
          open: options.props.tooltip === tip.key && collapsedRail,
          disabled: !collapsedRail,
          side: "right",
          align: "center",
        },
        onEmit: {
          RequestedOpen: () =>
            collapsedRail
              ? options.onEmit.ToggledTooltip?.({ _tag: "ToggledTooltip", key: tip.key })
              : undefined,
          RequestedClose: () =>
            options.props.tooltip === tip.key
              ? options.onEmit.ToggledTooltip?.({ _tag: "ToggledTooltip", key: null })
              : undefined,
        },
        view: (parts) => item({ trigger: parts.trigger, content: parts.content({}, tip.label) }),
      }),
  };
};

/**
 * Fuse's Sidebar. It draws the Sidebar's headless state with the consumer's `view`, inside a
 * `LocaleReader` unless `locale` is given.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The open states, the messages for the requests, the labels and locale, and the `view`.
 * @returns The Sidebar's view.
 */
export const Sidebar = <Msg, RV = never>(h: Html.H<Msg>, options: SidebarOptions<Msg, RV>) =>
  options.locale === undefined
    ? LocaleReader(h, {
        key: options.key ?? "",
        view: (reader) => draw(h, options, reader.locale ?? DEFAULT_LOCALE),
      })
    : draw(h, options, options.locale);
