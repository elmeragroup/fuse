import { cn } from "../../styles/cn";
import { tv } from "../../styles/tv";
import { menuItemClass, menuItemLabelWrapClass } from "../overlay/menu-row-classes";

/** The row-end placement that `trailing` and `shortcut` share. */
const trailing = cn("ms-auto text-muted-foreground in-data-highlighted:text-accent-foreground");

/**
 * The module-private recipe for the palette's parts. The palette box pads nothing. The input sits
 * the small surface gap, `--surface-gap-sm`, in from the box's edges. The list pads its rows with
 * the same inset in `styles/inner-corner/command.ts`. The footer places its hints the same inset
 * above the box's bottom edge and pads them inline, so their text lines up with the rows' text.
 *
 * - `input` is the InputGroup field box, inset from the palette's edges.
 * - `list` scrolls. In a palette box it takes the room the input and footer leave.
 * - `item` is the shared menu row, highlighted by Base UI's `data-highlighted`. A label the
 *   consumer wraps in an element wraps like bare text.
 * - `trailing` puts a part at the row's end, such as a page trigger's chevron.
 * - `shortcut` is `trailing` for a row's keys. A shortcut wider than its row wraps its keys onto
 *   more lines, each at the row's end.
 * - `empty` is a row-inset message that collapses while the list has matches.
 * - `status` is a line under the input, inset to the rows' text, that collapses while it is empty.
 * - `footer` and `hint` lay out the key hints under the list. A hint wider than the footer moves
 *   its label to a line under its caps, where the label wraps across the footer's width.
 * - `content` is the palette popup's layout, placed near the top of the viewport so the input
 *   stays put while the results shrink. `Command.Content` composes it after the modal face it
 *   shares with Dialog, which provides the surface, elevation and motion.
 */
export const commandVariants = tv({
  slots: {
    input: "m-(--surface-gap-sm) mb-0 w-auto shrink-0",
    list: "max-h-80 min-h-0 flex-1 scroll-py-(--surface-gap-sm) overflow-y-auto overscroll-contain",
    item: cn(
      menuItemClass,
      menuItemLabelWrapClass,
      // oxlint-disable-next-line fuse/forced-state-arm -- `menuItemClass` gives an enabled highlighted row its `forced-highlight` and a highlighted disabled row a CanvasText outline.
      "w-full data-highlighted:bg-accent data-highlighted:text-accent-foreground"
    ),
    trailing,
    shortcut: [trailing, "max-w-full flex-wrap justify-end"],
    empty: "text-sm px-(--row-px) py-6 text-center text-muted-foreground empty:p-0",
    status:
      "text-sm flex shrink-0 items-center gap-2 px-[calc(var(--surface-gap-sm)+var(--row-px))] py-(--surface-gap-sm) text-muted-foreground empty:p-0",
    footer:
      "text-xs flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-[calc(var(--surface-gap-sm)+var(--row-px))] py-(--surface-gap-sm) text-muted-foreground",
    hint: "inline-flex flex-wrap items-center gap-x-1.5 gap-y-1",
    content:
      "max-w-xl fixed top-[max(--spacing(4),12dvh)] left-1/2 flex max-h-[calc(100dvh-2*max(--spacing(4),12dvh))] w-[calc(100%-2rem)] -translate-x-1/2 flex-col overflow-hidden",
  },
});
