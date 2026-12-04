import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { propDisabledStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import {
  iconCrossfadeHidden,
  iconCrossfadeShown,
  iconCrossfadeTransition,
  selfFocusRingClass,
} from "@elmeragroup/fuse-core/styles/utils";

/**
 * The recipe for CheckboxCard's card: its edge, shadow and fill, and the disabled look on its
 * `isDisabled` arm. Neither renderer's checkbox-card entry exports it. The classes after it are the
 * card's other parts, which both renderers draw.
 */
export const checkboxCardStyles = tv({
  // The card is a control, so it keeps the `--border` edge and the plain `shadow-xs` where Card's
  // `--card-border` and `--card-shadow` go transparent in branded themes.
  base: "shadow-xs border-border",
  variants: {
    variant: {
      // Card.Root paints the card fill and states it as `--surface`.
      default: "",
      // The muted card swaps Card's fill, so it restates the text, `--surface` and muted text
      // Card states beside its own.
      muted:
        "bg-muted text-foreground [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-muted)]",
    },
    // The card is the whole control, so it takes the one disabled look on its `isDisabled`
    // arm: the prop, not a selector, carries the state to the card.
    isDisabled: {
      true: propDisabledStateFaceClass,
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

/** The card content's row: the label, then the right content. */
export const checkboxCardContentClass = cn("flex items-center justify-between gap-3");

/** The label around the checkbox and the text. */
export const checkboxCardLabelClass = cn(
  // oxlint-disable-next-line elmera/no-local-focus-ring -- label is not the focus target; the checkbox owns the adapter
  "group flex grow cursor-pointer items-center gap-3 bg-clip-padding outline-hidden has-disabled:cursor-not-allowed"
);

/** The round checkbox: the native outline off, and the shared focus ring on. */
export const checkboxCardControlClass = cn(
  // oxlint-disable-next-line elmera/no-local-focus-ring -- native outline off; ring comes from the shared adapter
  "flex shrink-0 items-center rounded-full text-foreground outline-hidden select-none",
  selfFocusRingClass
);

/** The checkbox's box, a grid cell the two glyphs share. */
export const checkboxCardControlBoxClass = cn("relative inline-grid size-6");

/**
 * The two glyphs, crossfaded by the checked state: the `Circle` shows while unchecked and the
 * filled `CheckCircle` while checked.
 *
 * @param checked - Whether the card is checked.
 * @returns The `circle` and `check` glyphs' classes.
 */
export const checkboxCardGlyphClasses = (checked: boolean) => ({
  circle: cn(
    "col-start-1 row-start-1 size-6 text-foreground",
    iconCrossfadeTransition,
    checked ? iconCrossfadeHidden : iconCrossfadeShown
  ),
  check: cn(
    "col-start-1 row-start-1 size-6 text-success",
    iconCrossfadeTransition,
    checked ? iconCrossfadeShown : iconCrossfadeHidden
  ),
});

/** The column of the tags and the title. */
export const checkboxCardHeadingClass = cn("flex flex-1 flex-col");

/** The row of tag badges. */
export const checkboxCardTagsClass = cn("flex items-center gap-2");

/** The card's title. */
export const checkboxCardTitleClass = cn("text-lg font-medium text-balance text-foreground");

/** The card's line of supporting text. */
export const checkboxCardDescriptionClass = cn("text-sm text-pretty text-foreground");
