import { itemVariants } from "@elmeragroup/fuse-core/components/item/item-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

// The classes of SelectionItem's shell, which both renderers draw: React Fuse's `SelectionItem.Shell`
// and Fuse for Effect UI's.

/** Item's `outline` arm, resolved once at module scope, since the shell always borrows it. */
export const outlineItemClass = itemVariants({ variant: "outline" });

// A connected stack's rows share one line per join: every row but the first drops its top border,
// and a checked one pulls itself up one pixel to paint that line itself. The checked test reads the
// control through this row's own label, so a checked row nested in a SubSection does not count. The
// dividers key on an adjacent selection row, not on first or last child, so a lone shell beside a
// Field.Description or Field.Error draws no line. A row with a row after it takes the divider on
// its bottom edge, which outranks the shell's resting edge, at specificity 0,2,0 over 0,1,0, and
// yields to a checked row's whole-box edge at 0,3,1. A checked row takes the checked divider on
// each edge it shares with a row, which outranks that box at 0,4,1. Every other edge keeps the row's own.
export const connectedStackClass = cn(
  "rounded-none not-first:border-t-0 first:rounded-t-lg last:rounded-b-lg has-[>label>[data-slot=selection-item-control]_[data-checked]]:not-first:-mt-px has-[>label>[data-slot=selection-item-control]_[data-checked]]:not-first:border-t",
  "[&:has(+[data-selection-item])]:border-b-selection-divider has-[>label>[data-slot=selection-item-control]_[data-checked]]:[&:has(+[data-selection-item])]:border-b-selection-checked-divider has-[>label>[data-slot=selection-item-control]_[data-checked]]:[[data-selection-item]+&]:border-t-selection-checked-divider"
);

// The label's `::before` is the row's click target. With automatic grid lines it covers the
// shell's padding box, so a row whose SubSections are all `mode="hidden"` toggles from its
// bottom inset like a plain row: the sub-section band keeps that 14px inset and lets clicks
// through to the target. Once the band holds a footer that shows, the target shrinks to the
// label row and the band takes its own clicks again, unless `isSubSectionSelectable` keeps the
// whole box. Child combinators keep a selection row nested in a SubSection from counting.
// Both checks read markers a consumer cannot replace: Fuse renders the band with no consumer
// props or `render`, and `Item.Footer`, which takes consumer props, writes `data-item-footer`
// after spreading them. The band checks its own children, so it still takes clicks when a
// Shell `render` wraps the label and the band in another element. The label's check needs the
// row as its parent, and `:where()` keeps that row selector from raising its specificity.
export const labelClass = cn(
  "contents cursor-pointer before:absolute before:inset-0 before:-z-1",
  "selection-row-disabled-part:cursor-not-allowed"
);
export const labelRowTargetClass = cn(
  "[:where([data-selection-item]:has(>[data-selection-item-band]>div>[data-item-footer]:not([data-item-footer=hidden])))>&]:before:row-[1/2]"
);
export const subSectionBandClass = cn(
  "pointer-events-none col-span-full grid grid-cols-subgrid pb-3.5",
  "has-[>div>[data-item-footer]:not([data-item-footer=hidden])]:pointer-events-auto"
);
// With `isSubSectionSelectable`, the band shows the label row's cursor, and the not-allowed one
// while the row is disabled.
export const selectableBandClass = cn("cursor-pointer", "selection-row-disabled-part:cursor-not-allowed");

// The row's first line, which the control and Actions center on: one line of the label text
// `--label-text` at `--label-leading` for a plain-text row, which inherits the shell's label type,
// or one line of SelectionItem.Title, `--label-text` at `leading-snug`, once the label row holds
// one. The shell owns it as `--selection-first-line`, so both parts read one value. The title
// test looks through the label only, so a row nested in a SubSection does not count.
export const firstLineClass = cn(
  "[--selection-first-line:var(--label-leading)] has-[>label_[data-slot=selection-item-title]]:[--selection-first-line:calc(var(--label-text)*var(--leading-snug))]"
);

// The row's fill, its text and its surface change together, each fill stated as `--surface` and
// `--surface-muted-foreground` beside it: `card-foreground` on the resting `card`, `foreground` on
// the checked `muted`, and on the disabled fill, `disabledShellClass`,
// `--selection-disabled-foreground`, the foreground on neutral `muted` and the muted foreground on
// branded `card`. The disabled hatch is an image over that fill, so a chart's cut-outs take the
// fill beneath it. The text arms set only `--item-foreground`, which the outline Item's one plain
// text utility reads, so a `text-*` in `className` replaces that utility in every state, and the
// label row and SubSection inherit it. Every shell states its own resting value, so a row nested
// in a SubSection does not inherit its parent's state. A description keeps its own muted text, and
// the control keeps its 50% face.
export const shellFillClass = cn(
  "bg-card [--item-foreground:--theme(--color-card-foreground)] [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-card)]",
  // oxlint-disable-next-line fuse/forced-state-arm -- the checked control inside shows the state
  "has-[>label>[data-slot=selection-item-control]_[data-checked]]:bg-muted has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--item-foreground:--theme(--color-foreground)] has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--surface-muted-foreground:--theme(--color-muted-foreground)] has-[>label>[data-slot=selection-item-control]_[data-checked]]:[--surface:--theme(--color-muted)]"
);

// The disabled row, by the `selection-row-disabled` variants of fuse.css, which also give the label
// and the selectable band their `not-allowed` cursor. A disabled row fills with the disabled
// background role, checked or not, and that fill also wins over a background class in
// `className`. The 45° hatch alternates 8px transparent bands with 8px of the hatch role: a black
// alpha in neutral themes, transparent in branded ones.
export const disabledShellClass = cn(
  "selection-row-disabled:cursor-not-allowed",
  "selection-row-disabled:bg-selection-disabled-background selection-row-disabled:[--surface-muted-foreground:--theme(--color-muted-foreground)] selection-row-disabled:[--surface:--theme(--color-selection-disabled-background)]",
  "selection-row-disabled:bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,--theme(--color-selection-disabled-hatch)_8px,--theme(--color-selection-disabled-hatch)_16px)]",
  "selection-row-disabled:[--item-foreground:--theme(--color-selection-disabled-foreground)]"
);

// The shell's own box: Item's outline row on a grid whose columns hold the control and the row,
// with the `--selection-*` edge and the checked edge.
export const shellBoxClass = cn(
  "relative isolate box-border grid items-stretch gap-0 gap-x-2.5 border-selection-border py-0 transition-colors has-[>label>[data-slot=selection-item-control]_[data-checked]]:border-selection-checked-border"
);

/**
 * The shell's columns, by where the control sits. In a card that is a direct child of a
 * horizontal group or list, the label column's percentage minimum acts as auto while the group
 * measures each card, so the longest word counts toward the line break. Once the card has a
 * width, 0% lets the label shrink beside the control even when a word is wider than the line.
 * Every other shell keeps a 0 minimum, so a card nested in a SubSection shrinks to its parent.
 */
export const shellColumnsClass = {
  start: cn(
    "grid-cols-[auto_minmax(0,1fr)] [:where([data-direction=horizontal])>&]:grid-cols-[auto_minmax(0%,1fr)]"
  ),
  end: cn(
    "grid-cols-[minmax(0,1fr)_auto] [:where([data-direction=horizontal])>&]:grid-cols-[minmax(0%,1fr)_auto]"
  ),
} as const;

/**
 * Direct children of a horizontal group or list share the line equally down to each card's
 * minimum width. A card in a SubSection sits in a column and keeps its natural height.
 */
export const ownCardClass = cn("rounded-lg [:where([data-direction=horizontal]>&)]:flex-1");

/**
 * The inset of the label row's two cells. A row with a SubSection leaves the bottom inset to the
 * band.
 *
 * @param hasSubSection - Whether the row draws a SubSection band.
 * @returns The cells' classes.
 */
export const rowCellClass = (hasSubSection: boolean): string =>
  cn("self-start pt-3.5", hasSubSection ? null : "pb-3.5");

// The slot's content box is one first line of the row tall and centers the control in it, so
// the control sits on the first line at either density. Its height replaces icon media's
// Item.Title line, which is 14px type, for SelectionItem.Description and the public
// Item.Description alike.
export const controlSlotClass = cn("box-content h-(--selection-first-line)");

/**
 * The content column keeps its longest word when the row decides whether Actions fits
 * beside it. The column can take the whole row when Actions moves below it.
 */
export const rowClusterClass = cn(
  "flex flex-wrap items-start gap-2.5 wrap-anywhere [:where(&>[data-slot=item-content])]:max-w-full",
  "not-has-[*]:block not-has-[*]:wrap-break-word"
);

// The band ignores pointers until a footer shows, so the cluster takes them back: content in
// a SubSection that `subSections` passes inside a wrapper stays clickable. A hidden footer
// turns them off for itself.
export const subClusterClass = cn("pointer-events-auto min-w-0 wrap-anywhere");

/** The list of rows inside a CheckboxItemGroup or a RadioItemGroup, beside the orientation recipe's `list`. */
export const selectionListClass = cn("select-none");

// A selection row's title takes the label text size with `leading-snug` as its `/snug` modifier,
// because a separate `leading-snug` before it would fall to tailwind-merge, and the theme's
// `--selection-title-weight`.
export const selectionTitleClass = cn(
  // A flex title gives anonymous text a minimum of one word even after the card shrinks.
  // Grid keeps the gap and alignment for icons and lets that word break inside the title.
  "grid max-w-full auto-cols-[minmax(0%,auto)] grid-flow-col wrap-break-word",
  "text-(length:--label-text)/snug font-[number:var(--selection-title-weight,400)]"
);

// A selection row's Actions box is at least one first line of the row tall, and its text takes
// that line height, so one line of text or a badge centers on the title's first line when it
// sits beside the title.
// Count the full value when the group measures each card. Actions keeps that width beside
// the title or on the next line. A value wider than the row wraps at spaces.
export const selectionActionsClass = cn(
  "min-h-(--selection-first-line) w-max max-w-full shrink-0 flex-wrap leading-(--selection-first-line)"
);

// A selection row's description takes the label text size, with `leading-normal` as the size's
// `/normal` modifier, and no line clamp.
export const selectionDescriptionClass = cn("text-(length:--label-text)/normal wrap-break-word");
