import { fieldBoxChromeClass } from "../../styles/field-box";
import { fieldReads, fieldSize } from "../../styles/field-size";
import {
  chipShellClass,
  chipsShellClass,
  listboxListShellClass,
  listboxPopupShellClass,
} from "../../styles/inner-corner/listbox";
import { withinStateFaceClass } from "../../styles/state-face";
import { triggerCaretClass } from "../../styles/trigger-caret";
import { tv } from "../../styles/tv";
import { withinFocusRingClass } from "../../styles/utils";
import {
  menuGroupLabelClass,
  menuItemClass,
  menuItemIndicatorClass,
  menuItemIndicatorRoomClass,
  menuItemLabelWrapClass,
  menuSeparatorClass,
} from "../overlay/menu-row-classes";
import { overlayTimedPopupClass } from "../overlay/overlay-classes";

/**
 * The module-private recipe for the Combobox caret and the parts of its open popup. It is not
 * exported from `@elmeragroup/fuse/combobox`. The chips field takes {@link comboboxChipsVariants}.
 *
 * - `trigger` sizes an icon the consumer puts in `Combobox.Trigger` beside the caret to 16px.
 * - `inputTrigger` is the caret button `Combobox.Input` renders in its trailing addon. It hides
 *   while the group holds a clear button, and keeps no pressed fill while the popup is open.
 * - `caret` draws CaretDown as the shared trigger caret, `triggerCaretClass`, and turns it half a
 *   turn while the popup is open.
 * - `content` is the shared timed popup on the listbox shell. It is at least the anchor's width:
 *   `Combobox.Input`'s whole field box, or an external anchor such as `Combobox.Chips`. A search
 *   group the popup directly owns takes its own 4px inline margin and a width that fits inside
 *   it, which overrides the `w-full` of `inputGroupRootClass` in `field-box.ts`, and the popup
 *   pads only above it. The phone field's country search is one such group. The popup pads
 *   nothing on the inline axis, so the List's own padding is the one inset its `--inner-corner`
 *   assumes.
 * - `list` is the listbox list shell, which pads the rows and publishes their corner, scrolling
 *   below 252px or the available height less 36px.
 * - `item` is the shared menu row with room for the trailing check, highlighted by Base UI's
 *   `data-highlighted`, which recolors its descendants. A label the consumer wraps in an element
 *   wraps like bare text.
 * - `itemIndicator` is the shared trailing check slot at 16px.
 * - `label` is the shared group label and `separator` the shared hairline.
 * - `empty` is a row: the row inset pads it, and its text stays fixed. It shows while the popup
 *   carries `data-empty`.
 */
export const comboboxVariants = tv({
  slots: {
    trigger: "[&_svg:not([class*='size-'])]:size-4",
    inputTrigger: "group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent",
    caret: [triggerCaretClass, "in-data-popup-open:rotate-180"],
    content: [
      overlayTimedPopupClass,
      listboxPopupShellClass,
      "group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-(--anchor-width) overflow-hidden has-[>[data-slot=input-group]]:pt-1.5 *:data-[slot=input-group]:mx-1 *:data-[slot=input-group]:h-(--control-h-sm) *:data-[slot=input-group]:w-[calc(100%---spacing(2))] *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none",
    ],
    list: [
      listboxListShellClass,
      "no-scrollbar max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto overscroll-contain",
    ],
    item: [
      menuItemClass,
      menuItemIndicatorRoomClass,
      menuItemLabelWrapClass,
      // oxlint-disable-next-line fuse/forced-state-arm -- `menuItemClass` gives an enabled highlighted row its `forced-highlight` and a highlighted disabled row a CanvasText outline.
      "w-full data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground",
    ],
    itemIndicator: menuItemIndicatorClass,
    label: menuGroupLabelClass,
    separator: menuSeparatorClass,
    empty:
      "text-sm hidden w-full justify-center px-(--row-px) py-(--row-py) text-center text-muted-foreground group-data-empty/combobox-content:flex",
  },
});

/**
 * The module-private recipe for the chips field, `Combobox.Chips`, and the chips in it.
 *
 * - `chips` is the field box, on the shared field chrome in `field-box.ts`. It reads its min height,
 *   inset, type and gap from the field size it writes through `field-size.ts`. It counts its border
 *   in its height with `box-border`, as every field box chrome does, in a preflight-free host too.
 *   Its row gap keeps the remove buttons' 24px targets on wrapped rows apart. It writes `--chip-h`,
 *   the one chip height, which `chip` reads and the sm padding subtracts.
 * - `chip` is one chip, `--chip-h` tall, with its label at its start. It is never wider than the
 *   chips box, and it clips nothing, so the remove button's 24px target and its focus ring reach
 *   past the chip's edge. A composed label's text truncates when it has the `truncate` class, on
 *   an element directly in the chip or inside a flex wrapper that is the chip's first child: that
 *   wrapper can shrink below its content. Every other child, such as a badge beside the label,
 *   keeps its width. An icon, an image and an empty element, such as a color dot, keep their size,
 *   in the chip and in each of its children. Text written bare beside an element can't shrink, so a long
 *   one pushes the remove button past the chips box. The cap and the children's sizing are
 *   `:where()` defaults, so a consumer's class wins. The chip keeps its content-based minimum, so in a
 *   consumer's one-line scrolling chips box a short chip keeps its label.
 * - `chipLabel` is a text label inside a chip. It fills a chip given a width, so the remove button
 *   stays at the chip's end, and truncates with an ellipsis when the chip reaches the chips box's
 *   width.
 *
 * `size` is `"default"`, the md control size, or `"sm"`, the sm control size. The default box
 * keeps the row padding of its shell. An sm box is too short for that padding around a chip, so
 * it centers one row of chips in its height instead: the height less the chip and the 1px borders,
 * halved. The size's padding is an unprefixed utility after the shell's, so a consumer's `py-*`
 * replaces it through tailwind-merge.
 */
export const comboboxChipsVariants = tv({
  slots: {
    chips: [
      fieldReads.minHeight(),
      fieldReads.inset(),
      fieldReads.type(),
      fieldReads.gap(),
      // Between wrapped rows the gap is at least 24px less a chip, so the 24px targets of the
      // remove buttons on two rows never overlap, as the sm gap alone lets them under a 14px root.
      // A single row's height is unchanged.
      "gap-y-[max(var(--field-gap,var(--control-gap-md)),calc(24px-var(--chip-h)))]",
      "[--chip-h:calc(var(--spacing)*5.5)]",
      // The shared field chrome, fill included, so the box matches Combobox.Input's InputGroup
      // root, with that root's disabled and read-only fills from its direct-child input.
      fieldBoxChromeClass,
      "flex flex-wrap items-center",
      "has-[>[data-focus-ring-control]:disabled]:bg-input/50",
      "has-[>[data-focus-ring-control][readonly]:not(:disabled)]:bg-muted",
      chipsShellClass,
      withinFocusRingClass,
      withinStateFaceClass,
    ],
    // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- moved as-is from combobox.tsx, where the rule did not reach it; the chip's density role is `fixed`
    chip: [
      "text-xs font-medium flex h-(--chip-h) w-fit items-center gap-1 bg-muted px-1.5 whitespace-nowrap text-foreground",
      // The chip asks `:has()` of itself, never of an element it does not own. A rule whose subject
      // is a bare `:has()` is tested on every element of the page, so a node mounting anywhere,
      // such as a chart tick, restyles its ancestors (`chart-restyle.browser.test.tsx`).
      "[:where(&)]:max-w-full [:where(&:has(>:first-child_.truncate)>:first-child)]:min-w-0",
      "[:where(&>*>:is(svg,img,:empty))]:shrink-0 [:where(&>:is(svg,img,:empty))]:shrink-0",
      chipShellClass,
    ],
    chipLabel: "min-w-0 grow truncate",
  },
  variants: {
    size: {
      default: { chips: fieldSize({ size: "default" }).box() },
      sm: { chips: [fieldSize({ size: "sm" }).box(), "py-[calc((var(--field-h)-var(--chip-h)-2px)/2)]"] },
    },
  },
  defaultVariants: {
    size: "default",
  },
});
