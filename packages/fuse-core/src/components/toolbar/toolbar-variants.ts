import { overlayPopupFillClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { separatorClass } from "@elmeragroup/fuse-core/components/separator/separator-class";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { toolbarShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/toolbar";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * The floor of a text box that is an item of a horizontal bar or of its group. The arms list the
 * text boxes a bar can hold: a `Toolbar.Input`, a Fuse `Input` that is a direct child and an
 * `InputGroup.Root`, which a Combobox input also draws. An Effect `Input` on the toolbar's input
 * part writes its own slot over `toolbar-input`, so the `input` arm matches it too. A Fuse `Input`
 * and an `InputGroup.Root` are `w-full`, and a `w-full` item in a wrapping row takes a row of its
 * own, so the floor's `flex-basis` replaces that width as the item's size along the row. It
 * replaces a consumer's `w-*` on the text box the same way.
 *
 * The text box grows into the row's free space from a floor of 11 digits of its own text plus its
 * inline inset at each end. An `Input` holds the 11 digits, and an `InputGroup.Root` gives part of
 * the floor to its addons. When the row has less room than the floor, the text box moves to the
 * next row. The floor counts in `ch` and in the field inset, so it follows 200% text, and it is
 * never wider than the bar. A consumer sets `--toolbar-input-floor` on the text box to change the
 * floor, and `max-w-*` caps it above the floor. The selector weighs one class.
 */
const toolbarInputFloorClass = [
  "data-horizontal:[&>:where([data-slot=toolbar-input],input[data-slot=input],[data-slot=input-group])]:flex-[1_1_var(--toolbar-input-floor,calc(11ch+2*var(--field-px,var(--control-px-md))+2px))]",
  "data-horizontal:[&>:where([data-slot=toolbar-input],input[data-slot=input],[data-slot=input-group])]:min-w-[min(100%,var(--toolbar-input-floor,calc(11ch+2*var(--field-px,var(--control-px-md))+2px)))]",
];

/**
 * The size along the row of a labeled field's root, such as a `NumberField` or a `SelectField`,
 * when it is an item of a horizontal bar or of its group. The root is `w-full`, so this `flex-basis`
 * replaces that width with the width of the field's content, from which the field grows into the
 * row's free space. It replaces a consumer's `w-*` on the field the same way, and `max-w-*` caps
 * the field. A field that does not fit beside the other items moves to the next row.
 *
 * The field takes no floor. A bar as wide as its items counts each item's content width, not its
 * `flex-basis` or a percentage `min-width`. A floor wider than a short field, such as a
 * `SelectField` showing "All" or a `Switch` in a `Field.Root`, would push that field onto a second
 * row in a bar with room. The selector weighs one class.
 */
const toolbarFieldClass = cn("data-horizontal:[&>:where([data-slot=field])]:flex-[1_1_content]");

/**
 * The recipe for the Toolbar parts that carry a look. This recipe is package-private. Buttons,
 * links and inputs take the look of the control they render. In a horizontal bar a text box also
 * takes the floor above, and a labeled field the width of its content.
 *
 * - `root` is the bar, the Toolbar shell, which rounds, pads and publishes `--inner-corner`, on a
 *   bordered popover fill, with its items 4px apart in a row, or a column when vertical. The bar is
 *   as wide as its items and no wider than its container, and it wraps its items onto more rows
 *   when they do not fit on one. It sizes to fit rather than to `max-content`, so in an auto grid
 *   track it wraps at the track's width instead of widening the track. A bar placed at `left-1/2`
 *   with a translate has only half its container to fit into, so its consumer gives it `w-max`. A
 *   vertical bar keeps one column and is never narrower than its widest item, so a label wider than
 *   its container widens the bar instead of overflowing its border.
 * - `group` lays its items out 4px apart in a row that wraps the same way, or a column in a
 *   vertical toolbar.
 * - `separator` is Separator's hairline across the toolbar, 4px short of the items' edges at each
 *   end.
 */
export const toolbarVariants = tv({
  slots: {
    root: [
      toolbarShellClass,
      overlayPopupFillClass,
      "flex w-fit max-w-full flex-wrap items-center gap-1 border-border data-vertical:min-w-min data-vertical:flex-col data-vertical:flex-nowrap",
      ...toolbarInputFloorClass,
      toolbarFieldClass,
    ],
    group: [
      "flex flex-wrap items-center gap-1 data-vertical:flex-col data-vertical:flex-nowrap",
      ...toolbarInputFloorClass,
      toolbarFieldClass,
    ],
    separator: [
      separatorClass,
      "data-horizontal:mx-1 data-horizontal:w-auto data-horizontal:self-stretch data-vertical:my-1",
    ],
  },
});
