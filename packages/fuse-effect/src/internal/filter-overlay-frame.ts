/**
 * The kit's `Menu` and `Popover` as DataTableFilter's add menu, value submenus and value popover
 * draw them, through the frames DropdownMenu and Popover draw theirs with: the positioner placed
 * and rounded, the menus holding a still pointer's highlight back, and no popup inside a
 * SkeletonReveal's ghost. Every part's face is the filter's recipe, as React Fuse's filter draws
 * Base UI's Menu and Popover parts with its own classes instead of DropdownMenu's and Popover's.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Menu as KitMenu, Popover as KitPopover } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import { isComposingKey } from "./composing-key";
import { elementMount, mountPart } from "./element-mount";
import { failureBoundary } from "./failure-boundary";
import { menuFrame, popoverFrame } from "./kit-overlay-frame";
import { makeOverlayExclusionReader } from "./overlay-exclusion";
import { styled } from "./styled";
import { tabStopsIn } from "./tab-stops";

const PopoverExclusionReader = makeOverlayExclusionReader("FilterOverlayFrame.Popover");

const MenuExclusionReader = makeOverlayExclusionReader("FilterOverlayFrame.Menu");

/** The kit popover's parts. */
export type PopoverParts = Component.Headless.Parts<typeof KitPopover>;

/** The kit menu's parts. */
export type MenuParts = Component.Headless.Parts<typeof KitMenu>;

type KitMenuOptions<Msg, RV, RF> = Parameters<typeof KitMenu<Msg, RV, RF>>[1];

/** The input types whose segments Tab walks inside the input before it leaves. */
const SEGMENTED = new Set(["date", "time", "datetime-local", "month", "week"]);

/** Whether an element is an input whose own segments take Tab. */
const isSegmentedInput = (element: Element): boolean =>
  isHTMLElementNamed(element, "input") && SEGMENTED.has(element.type);

/** An open list inside the popup, a Select's, which the focused option sits in. */
const OPEN_LIST = '[role="listbox"]';

/**
 * The Tab stop after an open Select's trigger, where Tab from its list goes as it closes, as in
 * React Fuse's popup. The Select draws its list before its trigger, so the browser's own Tab from
 * the list would stop on the trigger.
 */
const stopAfterOpenSelect = (popup: HTMLElement): HTMLElement | undefined => {
  const trigger = popup.querySelector('[role="combobox"][aria-expanded="true"]');
  const stops = tabStopsIn(popup);
  const index = stops.findIndex((stop) => stop === trigger);
  return index === -1 ? undefined : stops[index + 1];
};

/**
 * The element a menu popup's key listener sits on: the parent of the outermost menu's positioner.
 * The host delivers the app's own key handlers from its root, above it, and the kit's root menu
 * reads keys in a capture listener on that positioner, below it. A listener here runs between the
 * two, so the app's handlers see every key, and a key it cancels never reaches the kit.
 */
const keyGateOf = (popup: HTMLElement): HTMLElement | null => {
  let outer = popup;
  let up = popup.parentElement?.closest<HTMLElement>("[data-menu-popup]");
  while (up !== null && up !== undefined) {
    outer = up;
    up = up.parentElement?.closest<HTMLElement>("[data-menu-popup]");
  }
  return outer.parentElement?.closest("[popover]")?.parentElement ?? null;
};

/**
 * The keys a filter's menu popup takes before the kit's menu, which acts on them in a capture
 * listener on its positioner. The listener runs after the app's own handlers, and leaves alone a key
 * one of them canceled. Only the popup nearest the focused control acts, so a submenu inside its
 * parent's popup decides alone.
 *
 * - The Enter that ends an input method's composition stays the input's. Safari sends it with
 *   `isComposing` false and `keyCode` 229, which the kit's menu would take as a pick of the
 *   highlighted row. Its default stays.
 * - In a popup marked `data-native-tab`, Tab moves natively, as in React Fuse's portaled popups,
 *   where the kit's root menu would close on any Tab:
 *   - Toward another of the popup's Tab stops, the browser moves focus there.
 *   - From a date or time input at the popup's end, the browser walks the input's own segments,
 *     and then leaves the popup. Focus that lands on another control closes the menu through the
 *     kit's own outside focus. Focus that lands on nothing, with no control after the filter,
 *     closes it through the kit's Tab, which focuses the Trigger.
 *   - In a Select's open list, Shift+Tab is the Select's own, which closes its list and focuses its
 *     trigger. Tab closes the list and moves to the stop after its trigger.
 *
 *   Shift+Tab from the popup's first stop runs the kit's Tab, which closes the menu and focuses the
 *   Trigger, as from the search.
 */
const MenuKeysMount = elementMount("Fuse.DataTableFilter.MenuKeys", (popup) => {
  const view = popup.ownerDocument.defaultView;
  const gate = keyGateOf(popup);
  if (view === null || gate === null) return () => undefined;
  // A pending check returns early once the listener has left.
  const listening = new AbortController();
  /**
   * After a date input's Tab has moved focus, a popup whose focus went nowhere gets the kit's Tab,
   * which closes the menu. The listener lets that Tab through, as its target is no stop.
   */
  const closeIfFocusLeft = () => {
    if (listening.signal.aborted) return;
    const focused = popup.ownerDocument.activeElement;
    if (focused !== null && focused !== popup.ownerDocument.body) return;
    popup.dispatchEvent(new view.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
  };
  const onTab = (event: KeyboardEvent, target: HTMLElement) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !popup.hasAttribute("data-native-tab")) return;
    const list = target.closest(OPEN_LIST);
    if (list !== null && popup.contains(list)) {
      if (event.shiftKey) return;
      const after = stopAfterOpenSelect(popup);
      if (after === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      after.focus();
      return;
    }
    const stops = tabStopsIn(popup);
    const index = stops.indexOf(target);
    if (index === -1) return;
    const next = event.shiftKey ? index - 1 : index + 1;
    const toward = next >= 0 && next < stops.length;
    if (toward) {
      event.stopPropagation();
      return;
    }
    if (event.shiftKey || !isSegmentedInput(target)) return;
    event.stopPropagation();
    // The browser moves focus after this event, so the check waits for the next task.
    view.setTimeout(closeIfFocusLeft);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target;
    if (event.defaultPrevented || !isHTMLElement(target)) return;
    if (target.closest("[data-menu-popup]") !== popup) return;
    if (event.key === "Tab") {
      onTab(event, target);
      return;
    }
    if (event.key === "Enter" && isComposingKey(event) && isHTMLElementNamed(target, "input")) {
      event.stopPropagation();
    }
  };
  gate.addEventListener("keydown", onKeyDown, { capture: true, signal: listening.signal });
  return () => {
    listening.abort();
  };
});

/** The menu key listener as a headless part, beside the popup's own mounts. */
const MenuKeys = mountPart("FuseDataTableFilterMenuKeys", MenuKeysMount);

/**
 * The kit's menu through Fuse's menu frame.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The view helper.
 * @param options - The kit's options, and `nativeTab`, which lets Tab move between the popup's own
 *   controls, as in a drilled editor or a list with a footer, where the kit's menu would close.
 * @returns The exclusion reader around the kit menu.
 */
export const FilterMenu = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<KitMenuOptions<Msg, RV, RF>, "view"> & {
    readonly nativeTab: boolean;
    readonly view: (parts: MenuParts) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, nativeTab, ...kit } = options;
  return MenuExclusionReader(h, {
    key: kit.key,
    view: ({ excluded }): ReturnType<typeof KitMenu<Msg, RV, RF>> =>
      KitMenu(h, {
        ...kit,
        view: (menu) =>
          menuFrame(h, {
            ...failureBoundary(kit),
            menu,
            excluded,
            positionerClass: overlayPositionerClass,
            view: ({ positioner, backdrop, guard }) =>
              MenuKeys(h, {
                ...failureBoundary(kit),
                view: (keys) => {
                  const popup: MenuParts["popup"] = (element) =>
                    menu.popup(
                      styled(guard(keys.root(element)), "", nativeTab ? { "data-native-tab": "" } : {})
                    );
                  return view({ ...menu, positioner, popup, backdrop });
                },
              }),
          }),
      }),
  });
};

/**
 * The kit's popover through Fuse's popover frame. The positioner takes its content's widest size up
 * to the room on its side, since the kit's portal is an empty box.
 *
 * @template Msg - The message the popover's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The view helper.
 * @param options - The kit's options.
 * @returns The exclusion reader around the kit popover.
 */
export const FilterPopover = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitPopover<Msg, RV, RF>>[1], "view"> & {
    readonly view: (parts: PopoverParts) => View.Content<NoInfer<Msg>, RV>;
  }
) => {
  const { view, ...kit } = options;
  return PopoverExclusionReader(h, {
    key: kit.key,
    view: ({ excluded }): ReturnType<typeof KitPopover<Msg, RV, RF>> =>
      KitPopover(h, {
        ...kit,
        view: (popover) =>
          popoverFrame(h, {
            ...failureBoundary(kit),
            popover,
            excluded,
            positionerClass: "w-max max-w-(--available-width)",
            view: ({ positioner, portal }) => view({ ...popover, portal, positioner }),
          }),
      }),
  });
};
