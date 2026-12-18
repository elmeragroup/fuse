/**
 * Fuse's NavigationMenu for Effect UI: the kit's `NavigationMenu`, a navigation landmark whose
 * triggers open panels of links in one shared popup next to the open trigger, drawn from Fuse's
 * navigation menu recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. The consumer owns `value`, the item whose panel is open, and
 *   stores what `RequestedOpen` and `RequestedClose` ask for. The view draws the root, the list and
 *   its items with their triggers and links, then `panelPopup` inside the root, after the list,
 *   with the open item's `content` inside it. `value` names the item the popup shows, and stays the
 *   last one through the exit transition.
 * - Parts and their `data-slot`: `root` is `navigation-menu`, `list` is `navigation-menu-list`,
 *   `item` is `navigation-menu-item`, `trigger` is `navigation-menu-trigger`, `link` is
 *   `navigation-menu-link`, `content` is `navigation-menu-content`, and `indicator` is
 *   `navigation-menu-indicator`, as React Fuse writes them. The kit's `portal`, `positioner`,
 *   `popup` and `viewport` keep their names and signatures, drawn from Fuse's recipe, so a popup
 *   composed from them is placed and drawn as Fuse's. `panelPopup` draws them at once, as React
 *   Fuse's `NavigationMenu.Root` draws them itself. The popup is `navigation-menu-popup`; the
 *   portal, the positioner and the viewport carry no `data-slot`, as in React Fuse. The root and the list write `data-orientation`, which the
 *   recipe reads, as React Fuse's do.
 * - Triggers: a trigger takes the recipe's bar face in a horizontal menu and its row face in a
 *   vertical one, and ends with React Fuse's `CaretDown`, which points to the menu's `side`. In a
 *   bar it points down and turns while the panel is open. The kit writes `type="button"`, so a
 *   press does not submit a form.
 * - Opening: a press, Enter or Space on a trigger opens its panel, and a second press closes it. Down
 *   opens the focused trigger's panel in a horizontal menu, Right in a vertical one. Focus stays on
 *   the trigger. The mouse resting on a trigger 50ms opens its panel, and a panel opened by hover
 *   closes 50ms after the pointer leaves the triggers and the popup, as Base UI's defaults do. While a
 *   panel is open, hovering another trigger switches to it. A trigger drawn under a pointer that has
 *   not moved stays closed until the pointer moves, as in React Fuse. The kit opens on
 *   `pointerenter`, which the browser also fires on a trigger drawn under a still pointer, so the root
 *   holds those back with `StillPointerGuard`.
 * - Keyboard: the arrow keys move focus along the list's triggers and links, Left and Right swapped
 *   in a right-to-left list, by the nearest kit `DirectionProvider` or else the list's CSS
 *   `direction`, as the kit's lists read it. Tab from the open trigger
 *   goes to the panel's first stop, and Tab past the panel's last stop goes on to what follows the
 *   trigger and closes the panel, even when that is the next trigger. The trigger takes the first
 *   step itself, so it holds in WebKit, whose Tab skips links as Safari's does by default: the kit
 *   leaves that step to the browser when the panel's first link is the next stop in the page's
 *   order, as for the last trigger in a list, and WebKit then skipped the panel. Base UI's focus
 *   guards take the same step. Fuse's Tab steps find the popup and the focused element in the
 *   trigger's own tree, so they hold in a shadow root, and skip what the kit's Tab skips: hidden,
 *   inert and disabled elements, the content of a closed `<details>`, and an unchecked radio whose
 *   group has a checked one.
 * - Nested menus: a `NavigationMenu` drawn in a panel's `content` is a submenu, as a nested
 *   `NavigationMenu.Root` is in React Fuse. Give it `orientation: "vertical"` and `side: "right"`,
 *   usually with `align: "end"`, for React Fuse's submenu: its triggers are full-width rows with a
 *   caret pointing right, and its panel opens in a popup of its own beside the trigger while the outer
 *   panel stays open. Its value lives in the consumer's model next to the outer one: clear it as the
 *   outer panel closes, as React Fuse's submenu unmounts with its panel. A press, hover, Enter or
 *   Space on its trigger opens it, Escape from its panel closes it alone and returns focus to its
 *   trigger, and Tab past its panel's last stop closes it and goes on in the outer panel. For a
 *   submenu that shows its panels beside its list instead, use `NavigationMenuInline`.
 * - Panel switch: the incoming and outgoing panels fade and slide half their width from the side the
 *   pointer came from, as the recipe's Content does. The kit marks the viewport's containers around
 *   them with `data-starting-style` and `data-ending-style`, and writes the direction on the
 *   viewport, where Base UI marks the Content itself, so the viewport carries the recipe's motion
 *   onto its containers. These classes are Fuse for Effect UI's own: a page that loads React Fuse's
 *   `styles.css` alone swaps the panels without them, while the popup still resizes.
 * - Placement: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding` and
 *   `collisionAvoidance` go to the kit's `Positioning` through the menu's `props`. The defaults are
 *   React Fuse's: `bottom`, `start`, 8px from the trigger. The kit adds `sideOffset` as padding on
 *   the positioner's side facing the trigger, so the pointer crosses the gap inside the hover area,
 *   and the popup lands where Base UI's offset puts it. The viewport sizes the popup to the open
 *   panel and resizes it as the panel changes, through the `--popup-*` and `--positioner-*` variables
 *   the recipe reads, as Base UI's does. The positioner is sized by its
 *   content box, so under a preflight's `border-box` the offset padding does not narrow a popup that
 *   opens to the side.
 * - Top layer: the kit's portal is a manual popover in the top layer, so a transformed or clipping
 *   ancestor does not confine the popup. The positioner takes the shared overlay layer class, as in
 *   React Fuse.
 * - Dismissal and focus return: Escape, a press outside the root and the popup, focus leaving both,
 *   a second press on the open trigger, and the pointer leaving a panel opened by hover send
 *   `RequestedClose` with `escape-key`, `outside-press`, `focus-out`, `trigger-press` and
 *   `trigger-hover`. Escape with focus in the panel returns focus to the trigger. A link with
 *   `closeOnClick` sends `link-press`.
 * - Active link: `link`'s `active` marks the link to the current page with `aria-current="page"` and
 *   `data-active`, which the recipe reads, as Base UI's `active` does.
 * - Bar: a horizontal menu's list is a bar. Its triggers and the links directly in its items keep
 *   one line. The bar centers its items while they fit. Leave `justify-*` off the list, since a bar
 *   that overflows would push its first items past the start edge. Give the first item `ms-0` to
 *   start-align a bar that fits, or the last item `me-0` to end-align it. Once the items outgrow the
 *   list, it scrolls sideways in its own box from its start edge, and the root shrinks with its
 *   container. Give a wrapper around the root in a flex row `min-w-0` for the bar to scroll.
 * - Bar clip: once the list mounts, a bar clips only while it has a sideways scroll range, and an
 *   adornment that a trigger or link positions above or below itself, within the bar's width, shows
 *   whole while the bar fits. The list carries `data-fits` then. Before the list mounts, as in the
 *   server's HTML, the bar clips, as React Fuse's `NavigationMenu.List` does. A consumer's
 *   `overflow-*` class on the list wins in both cases.
 * - Bar scroll: core's `watchNavigationBar` scrolls the active link into view at mount and each time
 *   another link turns active. It also scrolls a trigger or link into view as it takes focus. When
 *   the bar or one of its items resizes, as when the bar first shows or a web font swaps in, it
 *   scrolls the item it last scrolled into view back into view. It scrolls only the list, never the
 *   page or another ancestor, in right-to-left text too. A bar the user scrolled stays where the
 *   user left it until another link turns active or an item takes focus, as React Fuse's
 *   `NavigationMenu.List` does. `NavigationMenuInline`'s list does not scroll, as React Fuse's
 *   inline Root's does not.
 *
 * **Decided differences from React Fuse**
 *
 * - Placement: the kit rounds the positioner's coordinates to the nearest device pixel. React
 *   Fuse's navigation menu keeps the exact coordinates, so a trigger between pixels can shift
 *   the panel by up to half a device pixel.
 * - The consumer draws the popup with `panelPopup`, inside the root after the list, and draws the
 *   open item's `content` inside it, choosing it by `value`. It is not named `popup`, because the
 *   kit's `popup` part keeps that name and its signature. React Fuse's `NavigationMenu.Content` sits in
 *   its item and Base UI moves it into the popup. The kit has no item that holds its own panel.
 * - Items have no `value` of their own: a trigger's `value` names its item.
 * - The popup is a `<div>`, inside the root. Base UI's popup is a second `<nav>`, which React Fuse
 *   portals into its theme scope or the `container`.
 * - No `container`, `defaultValue`, `onValueChange`, `actionsRef` or `onOpenChangeComplete`: the
 *   consumer's model owns `value`, `RequestedOpen` and `RequestedClose` stand for `onValueChange`,
 *   and `Settled` for `onOpenChangeComplete`.
 * - A link's box is the `box` option, `row` when left out. Give a link directly in a horizontal list
 *   `box: "bar"`. React Fuse picks it from where the link is drawn, which an Effect UI view does not
 *   know when it builds the link.
 * - `indicator` takes the `value` of the trigger it sits in, since a part does not know its item.
 * - A submenu's root is a second `<nav>` landmark, where React Fuse's nested Root is a `<div>`: the
 *   kit's `root` takes only a `<nav>`. Name it with an `aria-label`, such as the label of the trigger
 *   whose panel holds it, so the page's landmarks stay apart.
 * - A submenu's popup sits inside the outer popup in the page, in a top-layer portal of its own.
 *   Base UI portals it out of the outer popup.
 * - In a vertical submenu, Right on a trigger opens its panel, as in any vertical kit menu. Base UI's
 *   nested trigger leaves the key to the outer panel, which moves focus.
 * - A submenu's link with `closeOnClick` asks to close the submenu only, with `link-press`. Base UI's
 *   also closes the outer menu. Close the outer value too on that reason, in the consumer's update.
 * - Tab out of a panel in WebKit: past the panel's first link the browser skips the other links, and
 *   with the kit's panel drawn after the list it then goes on past the menu, closing the panel. Base
 *   UI's focus guard after the panel takes focus to the stop after the trigger, so for a trigger that
 *   is not the last in its list, such as Products before Services, React Fuse lands on the next
 *   trigger. The kit sends its `focus-out` close only from its own Tab handling, so a Fuse guard
 *   cannot take that step without losing the close; the cause is the kit's Tab order, see the
 *   upstream report. Chromium tabs every link in both renderers.
 * - Tab from a panel's last stop to the next trigger of the same menu closes the panel with
 *   `focus-out`, and so does Tab from a submenu's panel to the submenu's next trigger. React Fuse
 *   moves focus to that trigger and keeps the panel open, since Base UI closes only when focus
 *   leaves the root. The cause is the kit's Tab handling, which asks to close whenever Tab leaves
 *   the panel; see the upstream report.
 * - In a shadow root, Fuse takes the focus steps the kit takes only in a document, whose lookups do
 *   not see into a shadow root: Tab through the panel and out of it, and focus back on the trigger
 *   when Escape closes the panel. Tab from a panel's last stop to the next trigger keeps the panel
 *   open there, as React Fuse's does, since only the kit's own Tab handling asks to close on that
 *   step. The cause is the kit's document lookups; see the upstream report.
 * - The placement options are props of the menu, not of the root, because the kit's NavigationMenu
 *   owns its `Positioning`. `sideOffset` and `alignOffset` take numbers only.
 * - The kit's `arrow` is passed through unstyled. React Fuse has no arrow in the popup, only the
 *   trigger's `indicator`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { NavigationMenu as KitNavigationMenu } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { navigationMenuVariants } from "@elmeragroup/fuse-core/components/navigation-menu/navigation-menu-variants";
import { watchNavigationBar } from "@elmeragroup/fuse-core/dom/navigation-menu/navigation-bar";
import { CaretDown as CaretDownGlyph } from "@elmeragroup/fuse-core/icons/phosphor/caret-down";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { elementMount, mountPart } from "./internal/element-mount";
import { failureBoundary } from "./internal/failure-boundary";
import { InlineNavigation } from "./internal/inline-navigation";
import { excludedPortal, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { PanelFocus } from "./internal/panel-focus";
import { decorativeIcon } from "./internal/phosphor-icon";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("NavigationMenu");

type KitNavigationMenuParts = Component.Headless.Parts<typeof KitNavigationMenu>;

type KitNavigationMenuOptions<Msg, RV, RF> = Parameters<typeof KitNavigationMenu<Msg, RV, RF>>[1];

const slots = navigationMenuVariants();

const caretDown = decorativeIcon(CaretDownGlyph);

/** React Fuse's `NavigationMenu.Root` placement. */
const ALIGN = "start";
const SIDE_OFFSET = 8;

/**
 * The recipe's positioner, sized by its content box. The kit writes `sideOffset` as padding on the
 * positioner's side facing the trigger and sizes it to the popup through `--positioner-width` and
 * `--positioner-height`, so under a preflight's `border-box` the padding would come out of the
 * popup's room: a popup opened to the side, such as a submenu's, would wrap its rows.
 */
const positionerClass = cn(slots.positioner(), "box-content");

/**
 * The content recipe's switch motion, moved onto the kit's containers. The kit marks the incoming
 * and outgoing panels' containers, the viewport's children, with `data-starting-style` and
 * `data-ending-style`, and writes the direction on the viewport, where Base UI marks the Content
 * itself. The containers fade, and slide half their width from the side the pointer came from, as
 * the recipe's Content does. The kit waits for the containers' own transitions before it drops the
 * outgoing one, so the motion sits on them rather than on the panel inside.
 */
const switchMotionClass = cn(
  "*:ease-out *:transition-[opacity,translate] *:duration-300 *:data-ending-style:opacity-0 *:data-starting-style:opacity-0",
  "motion-safe:data-[activation-direction~=left]:*:data-starting-style:-translate-x-1/2 motion-safe:data-[activation-direction~=right]:*:data-starting-style:translate-x-1/2",
  "motion-safe:data-[activation-direction~=left]:*:data-ending-style:translate-x-1/2 motion-safe:data-[activation-direction~=right]:*:data-ending-style:-translate-x-1/2"
);

/**
 * The root both menus draw, from the recipe with React Fuse's slot and the menu's orientation.
 * `scrolls` is whether its list is a bar, the list of a horizontal menu that opens a popup.
 */
const rootPart = <B extends View.PartTarget<string>>(
  element: B,
  orientation: string,
  scrolls: boolean
): ReturnType<B["attr"]> =>
  styled(element, slots.root({ scrolls }), {
    "data-slot": "navigation-menu",
    "data-orientation": orientation,
  });

/**
 * The list both menus draw, from the recipe with React Fuse's slot and the menu's orientation.
 * `scrolls` is whether it is a bar, the list of a horizontal menu that opens a popup.
 */
const listPart = <B extends View.PartTarget<string>>(
  element: B,
  orientation: string,
  scrolls: boolean
): ReturnType<B["attr"]> =>
  styled(element, slots.list({ scrolls }), {
    "data-slot": "navigation-menu-list",
    "data-orientation": orientation,
  });

/**
 * Core's `watchNavigationBar` on a bar's list as a headless part, as the kit draws its own behavior.
 * Its `root`, on the list, adds the watch in a layer of its own, so the kit's parts on the same
 * builder keep their slots.
 */
const BarScroll = mountPart(
  "FuseNavigationMenuBarScroll",
  elementMount("Fuse.NavigationMenu.BarScroll", watchNavigationBar)
);

/** A link's box: the `md` control in a horizontal bar, or a row in a panel or a vertical list. */
export type NavigationMenuLinkBox = "bar" | "row";

/**
 * What a navigation menu's `link` takes: the kit link's options and the link's box.
 *
 * @template B - The link's builder.
 */
type NavigationMenuLinkOptions<B> = {
  /** The link's element. */
  readonly element: B;
  /** Whether the link points to the current page, which sets `aria-current="page"`. */
  readonly active?: boolean | undefined;
  /** Whether a press on the link asks to close the open panel, with `link-press`. */
  readonly closeOnClick?: boolean | undefined;
  /**
   * The link's box: `bar` for a link directly in a horizontal list, at the triggers' height, or
   * `row` for a link in a panel or a vertical list. `row` when left out.
   */
  readonly box?: NavigationMenuLinkBox | undefined;
};

/** What `panelPopup` draws around the panel: the popup's classes. */
export type NavigationMenuPanelPopupOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse navigation menu gives its `view`: the kit menu's state and its parts drawn from
 * Fuse's recipe, and `content`, `indicator` and `panelPopup`, which the kit does not have.
 * `panelPopup` draws the portal, positioner, popup and viewport at once. Every part named after the
 * kit's keeps the kit's signature, and `link` also takes the link's `box`.
 *
 * @template Msg - The message the menu's view sends.
 */
export type NavigationMenuParts<Msg> = Omit<KitNavigationMenuParts, "link"> & {
  /**
   * The consumer's `h.nav`, drawn as the landmark. Name it with an `aria-label`. Name a submenu's too,
   * such as after the trigger whose panel holds it, since it is a landmark of its own.
   */
  readonly root: KitNavigationMenuParts["root"];
  /**
   * The consumer's `h.ul`, drawn as the list of top-level items. In a horizontal menu it is a bar
   * that scrolls sideways once its items outgrow it. The bar centers its items while they fit. Leave
   * `justify-*` off it, since a bar that overflows would push its first items past the start edge.
   * Give the first item `ms-0` to start-align a bar that fits, or the last item `me-0` to end-align
   * it.
   */
  readonly list: KitNavigationMenuParts["list"];
  /** The consumer's `h.li`, drawn as one top-level item: a trigger or a link. */
  readonly item: KitNavigationMenuParts["item"];
  /**
   * The consumer's `h.button`, drawn as the trigger that opens the item named `value`, with its
   * caret last. `disabled` makes it ignore presses, hover and focus.
   */
  readonly trigger: KitNavigationMenuParts["trigger"];
  /** The consumer's `h.a` with an `href`, drawn as a link in the list or in a panel. */
  readonly link: (<B extends View.PartTarget<"a">>(
    options: NavigationMenuLinkOptions<B>
  ) => ReturnType<B["attr"]>) &
    Pick<KitNavigationMenuParts["link"], "~R">;
  /**
   * The consumer's `h.div`, drawn as the open item's panel. Draw it inside `panelPopup` while `value`
   * names its item. It pads its rows inside the popup's corner.
   */
  readonly content: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.span`, drawn as an arrow under the trigger of the item named `value`, shown
   * while that item's panel is open. Draw it inside the trigger. It holds a small triangle.
   */
  readonly indicator: <R = never>(options: {
    /** The indicator's element. */
    readonly element: TagBuilder<Msg, R, "span">;
    /** The item of the trigger it sits in. */
    readonly value: string;
  }) => TagBuilder<Msg, R, "span">;
  /**
   * The portal, the positioner, the popup and the viewport around `body`, the open item's panel, or
   * `undefined` while no panel shows. Draw it inside the root, after the list. It draws the
   * `portal`, `positioner`, `popup` and `viewport` parts.
   */
  readonly panelPopup: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: NavigationMenuPanelPopupOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * Fuse's NavigationMenu drawn on the kit's navigation menu.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with React Fuse's `align` and `sideOffset` when left out, and
 *   a `view` over the styled parts.
 * @returns The exclusion reader around the kit navigation menu.
 */
export const NavigationMenu = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitNavigationMenuOptions<Msg, RV, RF>, "view"> & {
    readonly view: (parts: NavigationMenuParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  const orientation = kit.props.orientation ?? "horizontal";
  const scrolls = orientation === "horizontal";
  // The caret points to the side the menu asks for, as React Fuse's does, not the one a flip lands on.
  const caretSide = kit.props.side ?? "bottom";
  return OverlayExclusionReader(h, {
    key: kit.key,
    view: ({ excluded }): ReturnType<typeof KitNavigationMenu<Msg, RV, RF>> =>
      KitNavigationMenu(h, {
        ...kit,
        props: {
          ...kit.props,
          align: kit.props.align ?? ALIGN,
          sideOffset: kit.props.sideOffset ?? SIDE_OFFSET,
        },
        // Inside a SkeletonReveal's ghost or leaving content the menu draws no panel, as Dialog.
        view: (menu) =>
          PanelFocus(h, {
            ...failureBoundary(kit),
            view: (focus) =>
              StillPointerGuard(h, {
                ...failureBoundary(kit),
                view: (still) =>
                  BarScroll(h, {
                    ...failureBoundary(kit),
                    view: (scroll) => {
                      const positioner: KitNavigationMenuParts["positioner"] = (element) =>
                        menu.positioner(styled(element, positionerClass));
                      const popup: KitNavigationMenuParts["popup"] = (element) =>
                        menu.popup(styled(element, slots.popup(), { "data-slot": "navigation-menu-popup" }));
                      const viewport: KitNavigationMenuParts["viewport"] = (element) =>
                        menu.viewport(styled(element, cn(slots.viewport(), switchMotionClass)));
                      const portal = excluded ? excludedPortal : menu.portal;
                      return view({
                        ...menu,
                        portal,
                        positioner,
                        popup,
                        viewport,
                        root: (element) => menu.root(rootPart(still.root(element), orientation, scrolls)),
                        // A vertical menu's list takes no watch. The watch's part still wraps the view,
                        // so a menu whose orientation changes does not replace the consumer's nodes.
                        list: (element) =>
                          menu.list(listPart(scrolls ? scroll.root(element) : element, orientation, scrolls)),
                        item: (element) =>
                          menu.item(styled(element, slots.item(), { "data-slot": "navigation-menu-item" })),
                        trigger: ({ element, value, disabled }) =>
                          menu.trigger({
                            element: withForward(
                              styled(focus.root(element), slots.trigger({ orientation }), {
                                "data-slot": "navigation-menu-trigger",
                              }),
                              // The caret follows the consumer's children, as React Fuse's does.
                              () => ({
                                append: [caretDown(slots.triggerIcon()).attr("data-side", caretSide)],
                              })
                            ),
                            value,
                            disabled,
                          }),
                        link: View.wrapPart(
                          menu.link,
                          <B extends View.PartTarget<"a">>({
                            element,
                            active,
                            closeOnClick,
                            box = "row",
                          }: NavigationMenuLinkOptions<B>) =>
                            menu.link({
                              element: styled(element, slots.link({ box }), {
                                "data-slot": "navigation-menu-link",
                              }),
                              active,
                              closeOnClick,
                            })
                        ),
                        content: (element) =>
                          styled(element, slots.content(), { "data-slot": "navigation-menu-content" }),
                        indicator: ({ element, value }) =>
                          styled(element, slots.indicator(), { "data-slot": "navigation-menu-indicator" })
                            .attrs({
                              "aria-hidden": "true",
                              "data-popup-open": menu.open && menu.value === value ? "" : undefined,
                            })
                            .children(h.span.class(slots.indicatorArrow())),
                        panelPopup: (popupOptions, ...body) =>
                          portal(h.div)?.children(
                            positioner(h.div).children(
                              popup(h.div.class(popupOptions.class)).children(
                                viewport(h.div).children(...body)
                              )
                            )
                          ),
                      });
                    },
                  }),
              }),
          }),
      }),
  });
};

/**
 * The parts a Fuse inline navigation menu gives its `view`, drawn from Fuse's navigation menu
 * recipe: the root, the list, its items, triggers and links, the viewport beside the list, and the
 * open item's `content` inside it.
 *
 * @template Msg - The message the menu's view sends.
 */
export type NavigationMenuInlineParts<Msg> = {
  /** The item whose panel shows, or `null`. */
  readonly value: string | null;
  /**
   * The consumer's `h.div`, drawn as the root around the list and the viewport. In a navigation
   * menu's panel it is part of that menu's landmark. A `h.nav` makes it a landmark of its own: name
   * it with an `aria-label`.
   */
  readonly root: <R = never, T extends "div" | "nav" = "div">(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.ul`, drawn as the list of items. */
  readonly list: <R = never>(element: TagBuilder<Msg, R, "ul">) => TagBuilder<Msg, R, "ul">;
  /** The consumer's `h.li`, drawn as one item: a trigger or a link. */
  readonly item: <R = never>(element: TagBuilder<Msg, R, "li">) => TagBuilder<Msg, R, "li">;
  /**
   * The consumer's `h.button`, drawn as the trigger that shows the panel of the item named `value`
   * in the viewport. It has no caret, since its panel is already beside the list.
   */
  readonly trigger: <R = never>(options: {
    /** The trigger's element. */
    readonly element: TagBuilder<Msg, R, "button">;
    /** The item the trigger shows, as `RequestedOpen` reports it and `value` takes it. */
    readonly value: string;
    /** Whether the trigger ignores presses and hover. */
    readonly disabled?: boolean | undefined;
  }) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.a` with an `href`, drawn as a link in the list or in a panel. */
  readonly link: <R = never>(options: {
    /** The link's element. */
    readonly element: TagBuilder<Msg, R, "a">;
    /** Whether the link points to the current page, which sets `aria-current="page"`. */
    readonly active?: boolean | undefined;
    /**
     * The link's box: `bar` for a link directly in a horizontal list, `row` when left out. This list
     * does not scroll, so a `bar` link's label can wrap, and the link grows taller to hold it.
     */
    readonly box?: NavigationMenuLinkBox | undefined;
  }) => TagBuilder<Msg, R, "a">;
  /**
   * The consumer's `h.div`, drawn as the viewport beside the list that holds the open item's
   * `content`. In a navigation menu's panel its rows round with the panel's corner.
   */
  readonly viewport: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the open item's panel. Draw it in the viewport while `value` names its item. */
  readonly content: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
};

type InlineNavigationOptions<Msg, RV, RF> = Parameters<typeof InlineNavigation<Msg, RV, RF>>[1];

/**
 * Fuse's inline navigation menu, React Fuse's `NavigationMenu.Root` with `inline`: a list of
 * triggers that shows the open item's panel in place, in a viewport beside the list, rather than in
 * a popup. Draw it in a navigation menu's `content` for a submenu that swaps the panel beside its
 * list as the pointer moves down it. No kit module draws a panel in place, so it is built the way
 * the kit builds its own: the consumer owns `value`, the item whose panel shows, and stores what
 * `RequestedOpen` asks for, and the parts take its builders.
 *
 * - Showing a panel: a press, Enter or Space on a trigger, or the mouse resting on it 50ms, asks to
 *   show its panel, as React Fuse's inline Root does. A trigger drawn under a pointer that has not
 *   moved asks for nothing until the pointer moves, as there. Nothing asks to hide one: a press on the trigger
 *   whose panel shows keeps it, and so does the pointer leaving. Give `value` the first item to show
 *   its panel together with the outer panel, as React Fuse's `defaultValue` does.
 * - Keyboard: the arrow keys along the list's axis move focus between its triggers and links without
 *   showing a panel, Left and Right swapped in a right-to-left list, by the nearest kit
 *   `DirectionProvider` or else the list's CSS `direction`. Tab goes from the open trigger to its
 *   panel's first stop, through the panel, and on to the stop after the trigger. Escape is the outer
 *   menu's: it closes the outer panel and returns focus to its trigger. All of these hold in a
 *   shadow root too.
 * - Parts and their `data-slot`: `root` is `navigation-menu`, `list` is `navigation-menu-list`,
 *   `item` is `navigation-menu-item`, `trigger` is `navigation-menu-trigger`, `link` is
 *   `navigation-menu-link`, `viewport` is `navigation-menu-viewport` and `content` is
 *   `navigation-menu-content`, as React Fuse writes them. The root and the list write
 *   `data-orientation`.
 *
 * Decided differences from React Fuse:
 *
 * - The consumer draws the open item's `content` in the viewport, choosing it by `value`, as for the
 *   popup's panel. React Fuse's `NavigationMenu.Content` sits in its item, and Base UI moves it into
 *   the viewport inside a `<div>` of its own.
 * - A trigger has no `aria-controls`, as React Fuse's has none, and no span with `aria-owns` that
 *   places the viewport after the trigger for assistive technology, as Base UI draws. The Tab order
 *   places it there for the keyboard.
 * - The panels swap without the fade React Fuse's Content runs as one replaces another.
 * - Tab visits each link in the panel in every engine. In WebKit, which skips links as Safari does by
 *   default, Base UI's focus guards move focus to the panel's first link, and the browser then skips
 *   the panel's other links.
 * - Tab out of the inline menu in WebKit, to a link after it in the outer panel, is the outer kit
 *   menu's step, which leaves the link to the browser: WebKit skips it and leaves the outer menu.
 *   Base UI's focus guards land on the next stop inside the outer menu.
 * - `link` has no `closeOnClick`. Draw a link that closes the outer panel with the outer menu's
 *   `link`.
 * - Only the arrow keys along the list's axis move focus. Base UI's list also moves it on the other
 *   axis's keys.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The props, `value` and `orientation`, `horizontal` when left out, with the
 *   `RequestedOpen` handler, and a `view` over the styled parts.
 * @returns The inline navigation menu.
 */
export const NavigationMenuInline = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<InlineNavigationOptions<Msg, RV, RF>, "view"> & {
    readonly view: (parts: NavigationMenuInlineParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...headless } = options;
  const orientation = headless.props.orientation ?? "horizontal";
  // Typed as `InlineNavigation`'s result, so the menu's requirements stay that call's rather than
  // the ones inferred through the guard.
  const inlineNavigation: ReturnType<typeof InlineNavigation<Msg, RV, RF>> = InlineNavigation(h, {
    ...headless,
    view: (inline) =>
      StillPointerGuard(h, {
        ...failureBoundary(headless),
        view: (still) =>
          view({
            value: inline.value,
            root: (element) => inline.root(rootPart(still.root(element), orientation, false)),
            list: (element) => inline.list(listPart(element, orientation, false)),
            item: (element) =>
              inline.item(styled(element, slots.item(), { "data-slot": "navigation-menu-item" })),
            trigger: ({ element, value, disabled }) =>
              inline.trigger({
                element: styled(element, slots.trigger({ orientation }), {
                  "data-slot": "navigation-menu-trigger",
                }),
                value,
                disabled,
              }),
            link: ({ element, active, box = "row" }) =>
              inline.link({
                element: styled(element, slots.link({ box }), {
                  "data-slot": "navigation-menu-link",
                }),
                active,
              }),
            viewport: (element) =>
              inline.viewport(
                styled(element, slots.inlineViewport(), { "data-slot": "navigation-menu-viewport" })
              ),
            content: (element) =>
              styled(element, slots.content(), { "data-slot": "navigation-menu-content" }),
          }),
      }),
  });
  return inlineNavigation;
};
