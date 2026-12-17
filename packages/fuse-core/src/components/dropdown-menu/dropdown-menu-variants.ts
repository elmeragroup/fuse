import { cn } from "../../styles/cn";
import { menuPopupShellClass } from "../../styles/inner-corner/menu";
import { tv } from "../../styles/tv";
import { selfFocusRingClass } from "../../styles/utils";
import {
  menuGroupLabelClass,
  menuItemClass,
  menuItemIndicatorClass,
  menuItemIndicatorRoomClass,
  menuItemInsetClass,
  menuSeparatorClass,
} from "../overlay/menu-row-classes";
import { overlayPositionerClass, overlayTimedPopupClass } from "../overlay/overlay-classes";

const itemClass = cn(
  selfFocusRingClass,
  menuItemClass,
  menuItemInsetClass,
  // Wrapped labels break like bare text without shrinking images or icons. Keys and other parts
  // keep the row's `wrap-break-word`, so a shortcut's keys stay whole.
  "[:where(&)>:not(svg,kbd):where(:not([data-slot]),[data-slot=span],[data-slot=text])]:wrap-anywhere",
  // oxlint-disable-next-line fuse/forced-state-arm -- Base UI sets `data-highlighted` on every focused row, and `menuItemClass` gives an enabled highlighted row its `forced-highlight` and a highlighted disabled row a CanvasText outline.
  "group/dropdown-menu-item focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-[variant=destructive]:text-error data-[variant=destructive]:focus:bg-error/10 data-[variant=destructive]:focus:text-error data-[variant=destructive]:*:[svg]:text-error"
);

/**
 * The module-private recipe for the menu's parts. It is not exported from
 * `@elmeragroup/fuse/dropdown-menu`. Geometry, the disabled face and icon sizing come from `menuItemClass`; the
 * highlight face is this family's, because Base UI spells it `focus:` on menu items.
 *
 * - `positioner` is the shared positioner, which never shows an outline.
 * - `content` and `subContent` are the shared timed popup on the menu shell, which rounds, pads and
 *   publishes `--inner-corner`. Each popup caps its width so long labels wrap before they push
 *   shortcuts off screen. It scrolls when its items exceed the available height. A submenu raises
 *   its shadow and is at least 96px wide.
 * - `item` is the row Item and LinkItem render, with the destructive tone.
 * - `checkableItem` is the row CheckboxItem and RadioItem render: `item` with room at its end for
 *   the indicator.
 * - `itemIndicator` is the shared trailing check slot.
 * - `subTrigger` is the row, which keeps the highlight while its submenu is open.
 * - `subTriggerCaret` pushes CaretRight to the row's end.
 * - `label` is the shared group label, inset with the rows, at Medium weight. Like a row, it breaks
 *   a word too wide for the popup.
 * - `separator` is the shared hairline.
 * - `shortcut` sets its keys at 12px with wide tracking at the row's end, muted until the row
 *   takes focus.
 */
export const dropdownMenuVariants = tv({
  slots: {
    // oxlint-disable-next-line elmera/no-local-focus-ring -- positioner is not a focus target
    positioner: [overlayPositionerClass, "outline-none"],
    content: [
      overlayTimedPopupClass,
      menuPopupShellClass,
      // oxlint-disable-next-line elmera/no-local-focus-ring -- popup chrome; items own the adapter
      "max-h-(--available-height) max-w-(--available-width) min-w-32 overflow-x-hidden overflow-y-auto outline-none data-closed:overflow-hidden",
    ],
    subContent: [
      overlayTimedPopupClass,
      menuPopupShellClass,
      "shadow-lg max-h-(--available-height) w-auto max-w-(--available-width) min-w-[96px] overflow-x-hidden overflow-y-auto data-closed:overflow-hidden",
    ],
    item: itemClass,
    checkableItem: [itemClass, menuItemIndicatorRoomClass],
    itemIndicator: menuItemIndicatorClass,
    subTrigger: [
      itemClass,
      // oxlint-disable-next-line fuse/forced-state-arm -- the companion covers only an enabled sub-trigger; one disabled while its popup is open drops the fill and shows its GrayText disabled face
      "data-popup-open:bg-accent data-popup-open:text-accent-foreground data-popup-open:not-data-disabled:forced-highlight",
    ],
    subTriggerCaret: "ml-auto",
    label: [menuGroupLabelClass, menuItemInsetClass, "font-medium wrap-anywhere"],
    separator: menuSeparatorClass,
    shortcut:
      "text-xs tracking-widest ml-auto text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground",
  },
});
