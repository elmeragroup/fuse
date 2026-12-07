import { cardVariants } from "@elmeragroup/fuse-core/components/card/card-variants";
import { fieldFrameVariants } from "@elmeragroup/fuse-core/components/field/field-frame-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { readOnlyFillCancelClass } from "@elmeragroup/fuse-core/styles/field-box";
import { textFieldCardShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/card";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

const frame = fieldFrameVariants();

/**
 * Public slot recipe. Its layout slots compose the FieldFrame recipe's slots, so the documented
 * names stay stable while the frame owns the defaults. It has no size axis, because TextField's
 * `size` goes to the inner Input, whose field box writes it. The reference's unused textarea slot
 * is left out.
 */
export const textFieldVariants = tv({
  slots: {
    base: frame.root(),
    fieldGroup: "w-auto",
    input: "",
    labelContainer: frame.labelRow(),
    label: "",
    container: frame.content(),
    // The input's wrapper and the trailing icon's positioning box.
    inputContainer: "relative",
    description: frame.description(),
    iconContainer: "pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 [&>svg]:size-4",
  },
  variants: {
    variant: {
      card: {
        // The card is the field box, so it takes the read-only fill and the borderless input
        // inside it cancels its own, which would paint a band across the card. The read-only fill
        // swaps Card's, so it restates `--surface` and its muted text beside it. It keeps the
        // `--border` edge, the field's boundary, and the plain `shadow-xs` of every field box,
        // where Card's `--card-border` and `--card-shadow` go transparent in branded themes.
        base: cn(
          cardVariants().base(),
          textFieldCardShellClass,
          "shadow-xs gap-0 border-border has-[input[readonly]:not(:disabled)]:bg-muted has-[input[readonly]:not(:disabled)]:[--surface-muted-foreground:--theme(--color-muted-foreground)] has-[input[readonly]:not(:disabled)]:[--surface:--theme(--color-muted)]"
        ),
        fieldGroup: "w-full border-none",
        input: cn("text-lg rounded-none border-none p-0", readOnlyFillCancelClass),
        label: "text-muted-foreground",
        container: "flex flex-row items-center gap-3",
        // The wrapper's zero flex basis sizes it from the row, not from the input's intrinsic
        // width, so the input fills whatever the description leaves. The description takes at
        // most half the row: past that it wraps, so it can never squeeze the input away.
        inputContainer: "min-w-0 flex-1",
        description: "max-w-1/2 text-muted-foreground",
      },
      inline: {
        base: "group/inline-field",
        // The input is the whole control, so the wrapper's hover repaints it only while it is
        // enabled: a disabled inline field keeps its resting border and fill (the state face).
        // The gate negates fuse.css's one `disabled-state` predicate. `not-disabled-state:`
        // adds no specificity and sorts with the `not-*` variants ahead of `focus-visible:`,
        // so `focus-visible:border-ring` still wins on a hovered, focused field. A read-only
        // inline field keeps the field box's read-only fill at rest, as a disabled one keeps its
        // disabled fill, so it never passes for plain text; the fill's `[readonly]` selector
        // outranks the hover and focus-within reveals.
        fieldGroup:
          "border-transparent bg-transparent group-focus-within/inline-field:bg-[var(--surface,var(--background))] group-hover/inline-field:not-disabled-state:border-input group-hover/inline-field:not-disabled-state:bg-[var(--surface,var(--background))] group-data-[invalid]/inline-field:border-error group-data-[invalid]/inline-field:bg-[var(--surface,var(--background))] focus-visible:border-ring",
      },
    },
    hidden: {
      true: {
        base: "hidden",
      },
    },
    isIconActive: {
      true: {
        fieldGroup: "relative",
        input: "truncate overflow-hidden pr-10 whitespace-nowrap",
      },
    },
  },
  defaultVariants: {
    hidden: false,
    isIconActive: false,
  },
});
