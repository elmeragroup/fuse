/**
 * Fuse's DropdownMenu for Effect UI: the kit's `Menu`, a button that opens a list of actions, links,
 * checkbox and radio items and submenus, drawn from Fuse's dropdown menu recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. The consumer owns `open` and stores what `RequestedOpen` and
 *   `RequestedClose` ask for, and `Picked` reports the item the user chose. `items` lists every
 *   item, link, checkbox, radio and submenu trigger with its label, in the order they are drawn, for
 *   the arrow keys, typeahead and filtering. The parts are the kit's, drawn from Fuse's recipe. The
 *   `positioner`, `popup`, `backdrop`, `checkboxItem`, `checkboxItemIndicator`, `radioItem` and
 *   `radioItemIndicator` keep the kit's signatures, so a popup or a checkable row composed from
 *   them is placed and drawn as Fuse's. `content`, which the kit does not have, draws the
 *   `positioner` and `popup` parts at once, as React Fuse's `DropdownMenu.Content` does, and
 *   `checkboxItemRow` and `radioItemRow` draw a checkable item with its indicator, as React Fuse's
 *   `DropdownMenu.CheckboxItem` and `DropdownMenu.RadioItem` do.
 * - Parts and their `data-slot`: `trigger` is `dropdown-menu-trigger`, `content` draws
 *   `dropdown-menu-content`, or `dropdown-menu-sub-content` in a submenu, `item` is
 *   `dropdown-menu-item`, `linkItem` is `dropdown-menu-link-item`, `checkboxItem` and `radioItem`
 *   are `dropdown-menu-checkbox-item` and `dropdown-menu-radio-item`, `checkboxItemIndicator` and
 *   `radioItemIndicator` are `dropdown-menu-checkbox-item-indicator` and
 *   `dropdown-menu-radio-item-indicator`,
 *   `radioGroup` is `dropdown-menu-radio-group`, `group` is `dropdown-menu-group`, `groupLabel` is
 *   `dropdown-menu-label`, `separator` is `dropdown-menu-separator`, `submenuTrigger` is
 *   `dropdown-menu-sub-trigger`, and `shortcut`, which the kit does not have, is
 *   `dropdown-menu-shortcut`. The positioner carries no `data-slot`, as in React Fuse, and React
 *   Fuse's `dropdown-menu-portal` has no counterpart, because the kit's positioner is the element in
 *   the top layer.
 * - Items: `item` takes React Fuse's `variant` and `inset`, `checkboxItemRow`, `radioItemRow` and
 *   `groupLabel` take `inset`. `checkboxItemRow` and `radioItemRow` draw the item's indicator, the
 *   `Check` glyph at the row's end while the item is checked, before the consumer's children, as
 *   React Fuse's do. A row composed from `checkboxItem` and `checkboxItemIndicator`, or the radio
 *   parts, draws the same, with the glyph the consumer puts in the indicator.
 * - Group labels: the kit names a `group` through `aria-labelledby` pointing at its `groupLabel`, so
 *   the label is `aria-hidden`, as Base UI writes it, and assistive technology reads its text once, as
 *   the group's name.
 * - Defaults: a prop passed as `undefined` keeps React Fuse's default, and an explicit `0` or
 *   `false` wins over it.
 * - Submenus: a submenu is another `DropdownMenu` drawn inside the parent's popup, with the
 *   parent's item value as `parentItem`. Its trigger is
 *   `menu.item({ element: submenu.submenuTrigger(h.div), value })`: the parent's `item` knows the
 *   sub-trigger and adds the item behavior only, so the row keeps the sub-trigger's face, its slot,
 *   a renamed one too, and its `CaretRight` at its end.
 * - Placement: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding` and
 *   `collisionAvoidance` go to the kit's `Positioning` through the menu's `props`. The defaults are
 *   React Fuse's: a root menu opens `bottom`, `start`, 4px from its trigger, and a submenu opens on
 *   the `right`, `start`, against its parent, 3px up so its first item lines up with its trigger.
 *   The popup flips and shifts to stay inside the viewport, is at most `--available-height` tall and
 *   scrolls past it. Each time the kit places the positioner, Fuse rounds the popup's place to the
 *   device pixel, the `sideOffset` padding included, as Floating UI rounds Base UI's. A submenu
 *   against a row of fractional width then lands on React Fuse's pixel and its text antialiases the
 *   same.
 * - Top layer: the kit's positioner is a manual popover in the top layer, so a transformed or
 *   clipping ancestor does not confine the popup. Its box is reset inline, as in Fuse's Tooltip for
 *   Effect UI, and so is the `backdrop`'s, which React Fuse does not draw. The positioner takes the
 *   shared overlay layer class, as in React Fuse.
 * - Focus: opening moves focus to the popup, or with ArrowDown or ArrowUp on the trigger to the
 *   first or last enabled item. The arrow keys, Home, End and typeahead move focus between the items,
 *   and the pointer moves it to the item it rests on, so the recipe's `focus:` highlight follows
 *   both. Closing returns focus to the trigger.
 * - A resting pointer: a menu or submenu that opens under a pointer that has not moved keeps the
 *   item the keys chose, and the pointer's first move takes the highlight to the item under it, as
 *   Base UI highlights on `mousemove`. The kit highlights on `pointerenter`, which the browser also
 *   fires on an item drawn under a still pointer, so the popup holds those back with
 *   `StillPointerGuard`. A submenu's row under a still pointer stays unhighlighted too, where Base
 *   UI's submenu trigger takes the highlight on `mouseenter`. Its row cannot take the highlight
 *   without also opening its submenu on hover, which Base UI does not do there.
 * - Dismissal: picking an `item`, Escape, a press outside and Tab send `RequestedClose` with
 *   `item-press`, `escape-key`, `outside-press` and `focus-out`. A checkbox, radio or link item
 *   keeps the menu open unless its `closeOnClick` says otherwise. Escape in a submenu closes the
 *   whole menu, as React Fuse's `DropdownMenu.Sub` does, unless `closeParentOnEsc` is false.
 * - Modality: a root menu is modal unless `modal` is false or hovering opened it, as with Base UI:
 *   the page does not scroll, a press outside only closes the menu, and the rest of the page is
 *   hidden from assistive technology.
 * - Forms: the trigger is `type="button"`, so a press does not submit its form.
 * - Labels: the positioner stays where the menu is drawn, so in a `<label>` the popup is the
 *   label's descendant. A press on its text, such as a group label, would activate the label, press
 *   the label's control and take focus out of the menu, so the positioner cancels a click inside it
 *   that no link, button or field of its own takes, and the click of a press that crosses its
 *   edge, while it sits in a label, as Fuse's Popover for Effect UI does. React Fuse's popup is
 *   portaled out of the label instead.
 *
 * **Decided differences from React Fuse**
 *
 * - `items` lists every item with its label, because the kit reads no items from the page. Base UI
 *   reads them from the rendered elements.
 * - Checked state lives in `items`: a checkbox or radio item is checked when its entry has
 *   `checked: true`. `Picked` reports the value, and for a checkbox item its new `checked`, where
 *   React Fuse has a `checked` and `onCheckedChange` per checkbox item and a `value` and
 *   `onValueChange` per radio group. An item's `onClick` is `Picked` too.
 * - No `defaultOpen`, `onOpenChange`, `actionsRef`, `handle` or payload: the consumer's model owns
 *   `open` and `triggerId`. `RequestedOpen` and `RequestedClose` stand for `onOpenChange`, and
 *   `Settled` for `onOpenChangeComplete`.
 * - No `container` and no portal. The kit's positioner is the top-layer element, where React Fuse
 *   portals the popup into its theme scope, so the popup takes its theme from its own ancestors.
 * - No trigger drawn apart from the menu, as React Fuse has none. The kit's `MenuTrigger` drops its
 *   `data-menu-active` marker as soon as the menu closes, before the menu looks it up to return
 *   focus, so focus would land on the page's body.
 * - React Fuse's `DropdownMenu.CheckboxItem` and `DropdownMenu.RadioItem` are `checkboxItemRow`
 *   and `radioItemRow` here, because the kit's `checkboxItem` and `radioItem` keep their names and
 *   signatures and draw no indicator. They take `inset`; the kit-named parts take the kit's options
 *   only, so a row composed from them writes `data-inset="true"` itself.
 * - The placement options are props of the menu, not of `content`, because the kit's `Menu` owns
 *   its `Positioning`. `sideOffset` and `alignOffset` take numbers only.
 * - `inset` is written as `data-inset="true"`, as React writes a `true` data attribute.
 * - Kit behavior, recorded: the kit keeps a closed submenu's positioner and popup in the page as a
 *   hidden popover, where Base UI unmounts them. It marks an open submenu's trigger
 *   `aria-expanded` and keeps it `data-highlighted` while focus is in the submenu. It writes
 *   `aria-checked` on the hidden indicators too.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Menu as KitMenu } from "effect/ui/kit";
import type { MenuTriggerOptions } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { dropdownMenuVariants } from "@elmeragroup/fuse-core/components/dropdown-menu/dropdown-menu-variants";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { CaretRight, Check } from "./icons";
import { excludedLayer, makeOverlayExclusionReader } from "./internal/overlay-exclusion";
import { Positioner } from "./internal/positioner";
import type { PositionerSettings } from "./internal/positioner";
import { StillPointerGuard } from "./internal/still-pointer-guard";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const OverlayExclusionReader = makeOverlayExclusionReader("DropdownMenu");

type KitMenuParts = Component.Headless.Parts<typeof KitMenu>;

type KitMenuOptions<Msg, RV, RF> = Parameters<typeof KitMenu<Msg, RV, RF>>[1];

const slots = dropdownMenuVariants();

const SUB_TRIGGER_SLOT = "dropdown-menu-sub-trigger";

/**
 * The caret hooks `submenuTrigger` adds. A builder keeps its hooks through every copy, so the
 * parent's `item` finds a submenu's trigger by its hook, after the consumer renames its slot too.
 */
const submenuCarets = new WeakSet<View.Forward>();

/** Whether `element` was drawn by a `submenuTrigger`. */
const isSubmenuTrigger = <Msg, R>(element: TagBuilder<Msg, R, "div">): boolean =>
  element.hooks?.some((hook) => submenuCarets.has(hook)) === true;

/** How a menu's positioner is drawn: it is the kit's manual popover, rounded, and guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: true, coordinates: "device-pixel", labelGuard: true };

/** The defaults a menu's props take over the kit's: placement, and a submenu's Escape. */
type Placement = Pick<
  KitMenuOptions<never, never, never>["props"],
  "side" | "align" | "sideOffset" | "alignOffset" | "closeParentOnEsc"
>;

/** React Fuse's `DropdownMenu.Content` placement. The side and the Escape stay the kit's. */
const ROOT_PLACEMENT: Placement = { align: "start", sideOffset: 4 };

/** React Fuse's `DropdownMenu.SubContent` placement, and its `DropdownMenu.Sub`'s Escape. */
const SUBMENU_PLACEMENT: Placement = {
  side: "right",
  align: "start",
  alignOffset: -3,
  sideOffset: 0,
  closeParentOnEsc: true,
};

/** How an item reads: `default`, or `destructive` in the `error` color, for an action such as Delete. */
export type DropdownMenuItemVariant = "default" | "destructive";

/** The kit's item options. */
type ItemOptions<Msg, R, T extends "div" | "a"> = {
  /** The consumer's builder, drawn as the item. */
  readonly element: TagBuilder<Msg, R, T>;
  /** The value the item reports in `Picked`, one of the `items`. */
  readonly value: string;
  /** Whether picking the item closes the menu. True for `item`, false for the others, when left out. */
  readonly closeOnClick?: boolean | undefined;
};

/** Pads a row's start by a 16px icon and its gap, so its text lines up with rows that start with an icon. */
type Inset = {
  /** Whether the row's text lines up with rows that start with an icon. */
  readonly inset?: boolean | undefined;
};

/** What `content` draws around the children: the popup's classes. */
export type DropdownMenuContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a Fuse dropdown menu gives its `view`: the kit menu's state and its parts drawn from
 * Fuse's recipe, `content`, which draws the positioner and the popup at once, `checkboxItemRow` and
 * `radioItemRow`, which draw a checkable item with its indicator, and `shortcut`. The `positioner`,
 * `popup`, `backdrop`, `checkboxItem`, `checkboxItemIndicator`, `radioItem` and
 * `radioItemIndicator` keep the kit's names and signatures.
 *
 * @template Msg - The message the menu's view sends.
 */
export type DropdownMenuParts<Msg> = Omit<
  KitMenuParts,
  "trigger" | "submenuTrigger" | "item" | "linkItem" | "radioGroup" | "group" | "groupLabel" | "separator"
> & {
  /** The consumer's `h.button`, with the kit trigger's options, drawn as the trigger. */
  readonly trigger: <R = never>(
    options: MenuTriggerOptions & { readonly element: TagBuilder<Msg, R, "button"> }
  ) => TagBuilder<Msg, R, "button">;
  /**
   * In a submenu, the consumer's `h.div` drawn as the parent's row that opens it, with a caret at
   * its end. Pass the result to the parent's `item`.
   */
  readonly submenuTrigger: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as an action. */
  readonly item: <R = never>(
    options: ItemOptions<Msg, R, "div"> &
      Inset & {
        /** The item's color. `default` when left out. */
        readonly variant?: DropdownMenuItemVariant | undefined;
      }
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.a` with an `href`, drawn as an item that is a link. */
  readonly linkItem: <R = never>(options: ItemOptions<Msg, R, "a">) => TagBuilder<Msg, R, "a">;
  /**
   * The consumer's `h.div`, drawn as an item that toggles a setting, with its check at its end while
   * checked, as React Fuse's `DropdownMenu.CheckboxItem` draws it. It draws the `checkboxItem` and
   * `checkboxItemIndicator` parts.
   */
  readonly checkboxItemRow: <R = never>(
    options: ItemOptions<Msg, R, "div"> & Inset
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn around radio items. */
  readonly radioGroup: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as an item of a radio group, with its check at its end while
   * checked, as React Fuse's `DropdownMenu.RadioItem` draws it. It draws the `radioItem` and
   * `radioItemIndicator` parts.
   */
  readonly radioItemRow: <R = never>(
    options: ItemOptions<Msg, R, "div"> & Inset
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn around related items. `group` names the group for its label. */
  readonly group: <R = never>(options: {
    readonly element: TagBuilder<Msg, R, "div">;
    readonly group: string;
  }) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the label that names the items of the `group` it sits in. */
  readonly groupLabel: <R = never>(
    options: { readonly element: TagBuilder<Msg, R, "div">; readonly group: string } & Inset
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as a line between groups of items. */
  readonly separator: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.span`, drawn as a keyboard shortcut at an item's end. It is text only and binds no key. */
  readonly shortcut: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The positioner and the popup around `body`. It draws the `positioner` and `popup` parts. */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: DropdownMenuContentOptions,
    ...body: C
  ) => TagBuilder<Msg, View.Requirements<C[number]>, "div">;
};

/** `data-inset` as React writes `data-inset={true}`, absent otherwise. */
const insetAttr = (inset: boolean | undefined) => (inset === true ? "true" : undefined);

/**
 * Fuse's DropdownMenu drawn on the kit's menu. It returns the kit call's own result.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, with React Fuse's placement for a menu or a submenu when left
 *   out, and a `view` over the styled parts.
 * @returns The kit menu.
 */
export const DropdownMenu = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitMenuOptions<Msg, RV, RF>, "view"> & {
    readonly view: (parts: DropdownMenuParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  const placement: Placement = kit.props.parentItem === undefined ? ROOT_PLACEMENT : SUBMENU_PLACEMENT;
  // A prop passed as `undefined` keeps React Fuse's default too, and an explicit `0` or `false` wins.
  const props = {
    ...kit.props,
    side: kit.props.side ?? placement.side,
    align: kit.props.align ?? placement.align,
    sideOffset: kit.props.sideOffset ?? placement.sideOffset,
    alignOffset: kit.props.alignOffset ?? placement.alignOffset,
    closeParentOnEsc: kit.props.closeParentOnEsc ?? placement.closeParentOnEsc,
  };
  return KitMenu<Msg, RV, RF>(h, {
    ...kit,
    props,
    view: (menu) => {
      // The kit gives the checkbox and radio items one type, and their indicators another.
      const checkable =
        (part: KitMenuParts["checkboxItem"], slot: string): KitMenuParts["checkboxItem"] =>
        (options) =>
          part({
            ...options,
            element: styled(options.element, slots.checkableItem(), { "data-slot": slot }),
          });
      const indicator =
        (part: KitMenuParts["checkboxItemIndicator"], slot: string): KitMenuParts["checkboxItemIndicator"] =>
        (options) =>
          part({
            ...options,
            element: styled(options.element, slots.itemIndicator(), { "data-slot": slot }),
          });
      const checkboxItem = checkable(menu.checkboxItem, "dropdown-menu-checkbox-item");
      const checkboxItemIndicator = indicator(
        menu.checkboxItemIndicator,
        "dropdown-menu-checkbox-item-indicator"
      );
      const radioItem = checkable(menu.radioItem, "dropdown-menu-radio-item");
      const radioItemIndicator = indicator(menu.radioItemIndicator, "dropdown-menu-radio-item-indicator");
      const checkableRow =
        (
          item: KitMenuParts["checkboxItem"],
          mark: KitMenuParts["checkboxItemIndicator"]
        ): DropdownMenuParts<Msg>["checkboxItemRow"] =>
        ({ element, value, closeOnClick, inset }) =>
          item({ element: element.attr("data-inset", insetAttr(inset)), value, closeOnClick }).children(
            mark({ element: h.span, value })?.children(Check(h))
          );
      // Inside a SkeletonReveal's ghost or leaving content the menu draws no popup, as Dialog.
      return OverlayExclusionReader(h, {
        view: ({ excluded }) =>
          Positioner(h, {
            view: (adapter) =>
              StillPointerGuard(h, {
                view: (still) => {
                  const positioner: KitMenuParts["positioner"] = excluded
                    ? excludedLayer
                    : (element) =>
                        menu.positioner(styled(adapter.root(element, POSITIONER), slots.positioner()));
                  const popup: KitMenuParts["popup"] = (element) =>
                    menu.popup(
                      menu.nested
                        ? styled(still.root(element), slots.subContent(), {
                            "data-slot": "dropdown-menu-sub-content",
                          })
                        : styled(still.root(element), slots.content(), {
                            "data-slot": "dropdown-menu-content",
                          })
                    );
                  // The backdrop is a manual popover too, and React Fuse draws none, so it keeps only the
                  // reset, and an excluded menu hides it as it hides the positioner.
                  const backdrop: KitMenuParts["backdrop"] = excluded
                    ? excludedLayer
                    : (element) => menu.backdrop(adapter.popoverBox(element));
                  return view({
                    ...menu,
                    positioner,
                    popup,
                    backdrop,
                    trigger: ({ element, ...trigger }) =>
                      menu.trigger({
                        ...trigger,
                        element: styled(
                          element.attrs({ "data-slot": "dropdown-menu-trigger" }),
                          selfFocusRingClass
                        ),
                      }),
                    submenuTrigger: (element) => {
                      const face = styled(
                        element.attrs({ "data-slot": SUB_TRIGGER_SLOT }),
                        slots.subTrigger()
                      ).forward((node) =>
                        node.children(CaretRight(h, { element: h.svg.class(slots.subTriggerCaret()) }))
                      );
                      const caret = face.hooks?.at(-1);
                      if (caret !== undefined) submenuCarets.add(caret);
                      return menu.submenuTrigger(face);
                    },
                    item: ({ element, value, closeOnClick, inset, variant = "default" }) =>
                      menu.item({
                        // A submenu's trigger already carries its slot and face, so it takes the item's behavior only.
                        element: isSubmenuTrigger(element)
                          ? element.attr("data-inset", insetAttr(inset))
                          : styled(
                              element.attrs({
                                "data-slot": "dropdown-menu-item",
                                "data-inset": insetAttr(inset),
                                "data-variant": variant,
                              }),
                              slots.item()
                            ),
                        value,
                        closeOnClick,
                      }),
                    linkItem: ({ element, value, closeOnClick }) =>
                      menu.linkItem({
                        element: styled(
                          element.attrs({ "data-slot": "dropdown-menu-link-item" }),
                          slots.item()
                        ),
                        value,
                        closeOnClick,
                      }),
                    checkboxItem,
                    checkboxItemIndicator,
                    radioItem,
                    radioItemIndicator,
                    checkboxItemRow: checkableRow(checkboxItem, checkboxItemIndicator),
                    radioGroup: (element) =>
                      menu.radioGroup(element.attrs({ "data-slot": "dropdown-menu-radio-group" })),
                    radioItemRow: checkableRow(radioItem, radioItemIndicator),
                    group: ({ element, group }) =>
                      menu.group({ element: element.attrs({ "data-slot": "dropdown-menu-group" }), group }),
                    groupLabel: ({ element, group, inset }) =>
                      menu.groupLabel({
                        element: styled(
                          element.attrs({
                            "data-slot": "dropdown-menu-label",
                            "data-inset": insetAttr(inset),
                            // The group's `aria-labelledby` names it, so the label is hidden, as Base UI hides it.
                            "aria-hidden": "true",
                          }),
                          slots.label()
                        ),
                        group,
                      }),
                    separator: (element) =>
                      menu.separator(
                        styled(element.attrs({ "data-slot": "dropdown-menu-separator" }), slots.separator())
                      ),
                    shortcut: (element) =>
                      styled(element.attrs({ "data-slot": "dropdown-menu-shortcut" }), slots.shortcut()),
                    content: (contentOptions, ...body) =>
                      positioner(h.div).children(popup(h.div.class(contentOptions.class)).children(...body)),
                  });
                },
              }),
          }),
      });
    },
  });
};
