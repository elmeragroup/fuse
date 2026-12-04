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
 *   the recipe reads, as Base UI's does. The kit writes the positioner's `left` and `top`
 *   unrounded, and so does Base UI's NavigationMenu, which places its positioner by its adaptive
 *   origin rather than Floating UI's rounded styles, so the popup stays at its exact place, unlike
 *   Fuse's other anchored popups, which round to the device pixel. The positioner is sized by its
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
 *
 * **Decided differences from React Fuse**
 *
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
import type * as View from "effect/ui/View";

import { navigationMenuVariants } from "@elmeragroup/fuse-core/components/navigation-menu/navigation-menu-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { CaretDown } from "./icons";
import { InlineNavigation } from "./internal/inline-navigation";
import { excludedPortal, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { PanelFocus } from "./internal/panel-focus";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("NavigationMenu");

type KitNavigationMenuParts = Component.Headless.Parts<typeof KitNavigationMenu>;

type KitNavigationMenuOptions<Msg, RV, RF> = Parameters<typeof KitNavigationMenu<Msg, RV, RF>>[1];

const slots = navigationMenuVariants();

/**
 * How the menu's positioner is drawn: inside the kit's portal, at the kit's exact coordinates, as
 * Base UI's NavigationMenu places its positioner by its adaptive origin rather than Floating UI's
 * rounded styles, and without a label guard, as a navigation landmark does not sit in a label.
 */
const POSITIONER: PositionerSettings = { popoverBox: false, coordinates: "exact", labelGuard: false };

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

/** A link's box: the `md` control in a horizontal bar, or a row in a panel or a vertical list. */
export type NavigationMenuLinkBox = "bar" | "row";

/** What `panelPopup` draws around the panel: the popup's classes. */
export type NavigationMenuPanelPopupOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse navigation menu gives its `view`: the kit menu's state and its parts drawn from
 * Fuse's recipe, and `content`, `indicator` and `panelPopup`, which the kit does not have.
 * `panelPopup` draws the portal, positioner, popup and viewport at once. The `portal`,
 * `positioner`, `popup`, `viewport` and `arrow` keep the kit's names and signatures.
 *
 * @template Msg - The message the menu's view sends.
 */
export type NavigationMenuParts<Msg> = Omit<
  KitNavigationMenuParts,
  "root" | "list" | "item" | "trigger" | "link"
> & {
  /**
   * The consumer's `h.nav`, drawn as the landmark. Name it with an `aria-label`. Name a submenu's too,
   * such as after the trigger whose panel holds it, since it is a landmark of its own.
   */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "nav">) => TagBuilder<Msg, R, "nav">;
  /** The consumer's `h.ul`, drawn as the list of top-level items. */
  readonly list: <R = never>(element: TagBuilder<Msg, R, "ul">) => TagBuilder<Msg, R, "ul">;
  /** The consumer's `h.li`, drawn as one top-level item: a trigger or a link. */
  readonly item: <R = never>(element: TagBuilder<Msg, R, "li">) => TagBuilder<Msg, R, "li">;
  /** The consumer's `h.button`, drawn as the trigger that opens the item named `value`, with its caret last. */
  readonly trigger: <R = never>(options: {
    /** The trigger's element. */
    readonly element: TagBuilder<Msg, R, "button">;
    /** The item the trigger opens, as `RequestedOpen` reports it and `value` takes it. */
    readonly value: string;
    /** Whether the trigger ignores presses, hover and focus. */
    readonly disabled?: boolean | undefined;
  }) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.a` with an `href`, drawn as a link in the list or in a panel. */
  readonly link: <R = never>(options: {
    /** The link's element. */
    readonly element: TagBuilder<Msg, R, "a">;
    /** Whether the link points to the current page, which sets `aria-current="page"`. */
    readonly active?: boolean | undefined;
    /** Whether a press on the link asks to close the open panel, with `link-press`. */
    readonly closeOnClick?: boolean | undefined;
    /**
     * The link's box: `bar` for a link directly in a horizontal list, the `md` control size beside
     * the triggers, or `row` for a link in a panel or a vertical list. `row` when left out.
     */
    readonly box?: NavigationMenuLinkBox | undefined;
  }) => TagBuilder<Msg, R, "a">;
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
 * Fuse's NavigationMenu drawn on the kit's navigation menu. It returns the kit call's own result.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with React Fuse's `align` and `sideOffset` when left out, and
 *   a `view` over the styled parts.
 * @returns The kit navigation menu.
 */
export const NavigationMenu = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitNavigationMenuOptions<Msg, RV, RF>, "view"> & {
    readonly view: (parts: NavigationMenuParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  const orientation = kit.props.orientation ?? "horizontal";
  // The caret points to the side the menu asks for, as React Fuse's does, not the one a flip lands on.
  const caretSide = kit.props.side ?? "bottom";
  return KitNavigationMenu<Msg, RV, RF>(h, {
    ...kit,
    props: {
      ...kit.props,
      align: kit.props.align ?? ALIGN,
      sideOffset: kit.props.sideOffset ?? SIDE_OFFSET,
    },
    // Inside a SkeletonReveal's ghost or leaving content the menu draws no panel, as Dialog.
    view: (menu) =>
      OverlayExclusionReader(h, {
        view: ({ excluded }) =>
          PanelFocus(h, {
            view: (focus) =>
              Positioner(h, {
                view: (adapter) =>
                  StillPointerGuard(h, {
                    view: (still) => {
                      const positioner: KitNavigationMenuParts["positioner"] = (element) =>
                        menu.positioner(styled(adapter.root(element, POSITIONER), positionerClass));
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
                        root: (element) =>
                          menu.root(
                            styled(still.root(element), slots.root(), {
                              "data-slot": "navigation-menu",
                              "data-orientation": orientation,
                            })
                          ),
                        list: (element) =>
                          menu.list(
                            styled(element, slots.list(), {
                              "data-slot": "navigation-menu-list",
                              "data-orientation": orientation,
                            })
                          ),
                        item: (element) =>
                          menu.item(styled(element, slots.item(), { "data-slot": "navigation-menu-item" })),
                        trigger: ({ element, value, disabled }) =>
                          menu.trigger({
                            element: styled(focus.root(element), slots.trigger({ orientation }), {
                              "data-slot": "navigation-menu-trigger",
                            }).forward((node) =>
                              // The caret follows the consumer's children, as React Fuse's does.
                              node.children(
                                CaretDown(h, {
                                  element: h.svg.class(slots.triggerIcon()).attrs({
                                    "aria-hidden": "true",
                                    "data-side": caretSide,
                                  }),
                                })
                              )
                            ),
                            value,
                            disabled,
                          }),
                        link: ({ element, active, closeOnClick, box = "row" }) =>
                          menu.link({
                            element: styled(element, slots.link({ box }), {
                              "data-slot": "navigation-menu-link",
                            }),
                            active,
                            closeOnClick,
                          }),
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
    /** The link's box: `bar` for a link directly in a horizontal list, `row` when left out. */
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
  return InlineNavigation<Msg, RV, RF>(h, {
    ...headless,
    view: (inline) =>
      StillPointerGuard(h, {
        view: (still) =>
          view({
            value: inline.value,
            root: (element) =>
              inline.root(
                styled(still.root(element), slots.root(), {
                  "data-slot": "navigation-menu",
                  "data-orientation": orientation,
                })
              ),
            list: (element) =>
              inline.list(
                styled(element, slots.list(), {
                  "data-slot": "navigation-menu-list",
                  "data-orientation": orientation,
                })
              ),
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
                element: styled(element, slots.link({ box }), { "data-slot": "navigation-menu-link" }),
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
};
