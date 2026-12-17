import { cn } from "../../styles/cn";
import { numberFieldGroupClass } from "../../styles/field-box";
import { fieldReads, fieldSize } from "../../styles/field-size";
import { withinStateFaceControlClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";
import { withinFocusRingControlClass } from "../../styles/utils";

/**
 * The recipe for NumberField's control, shared by both renderers. It is not exported from
 * `@elmeragroup/fuse/number-field`.
 *
 * - `group` is the field box around the input, the denomination and the steppers. `size` writes
 *   the field size on it through `field-size.ts`, `"default"` the md control size and `"sm"` the sm
 *   one, and the box reads its height from it. `isMuted` gives it the muted fill of a disabled or
 *   read-only field.
 * - `input` fills the group's height and the width the denomination and steppers leave, with the
 *   field's text-entry type and up to the field's inline inset.
 * - `denomination` is the muted unit suffix between the input and the steppers, inset by up to the xs
 *   control padding, `--control-px-xs`.
 * - `steppers` is the full-height row that holds the two steppers.
 * - `stepper` is one stepper. It is a part of the control, not a whole control. At rest it paints
 *   no fill of its own and shows the group's, so it matches the box in every theme, and the
 *   group's within-target state face dims the disabled field once, steppers included. A stepper
 *   disabled on its own at a bound keeps the part look, a muted fill and glyph with the
 *   `not-allowed` cursor, and its hover fill sits behind the `enabled-hover:` gate. Each stepper
 *   is a full-height column `--control-h-xs` wide, floored at 24px for a host root below 16px, so
 *   its target meets the 24px floor at both densities. Stacked steppers cannot fit two 24px
 *   targets in the dense control height.
 */
export const numberFieldVariants = tv({
  slots: {
    // Reserve one stepper and half the input minimum in each half of the group.
    // The unit uses its own font size, so it needs the minimum in field text units.
    group: cn(
      numberFieldGroupClass,
      "[--number-inset:var(--field-px,var(--control-px-md))]",
      "[--number-room:calc(50%-max(var(--control-h-xs),24px))]",
      "[--number-input-min:calc(var(--number-min-ems)*1em)] [--number-min-ems:1.5]",
      "[--number-input-px:clamp(0px,var(--number-room)-var(--number-input-min)/2,var(--number-inset))]",
      // Keep padding outside the flexible input's minimum even under a host's border-box reset.
      // A consumer's flex-none replaces flex-1, so a fixed width still includes padding.
      "[&>input[data-focus-ring-control].flex-1]:box-content!"
    ),
    input: cn(
      "box-border h-full w-full min-w-[var(--number-input-min,0px)] flex-1 border-0 bg-transparent py-0 tabular-nums",
      "px-[var(--number-input-px,var(--field-px,var(--control-px-md)))]",
      fieldReads.entryType(),
      withinFocusRingControlClass,
      withinStateFaceControlClass
    ),
    // Clamp the unit to one line. With nowrap, its full width sets the minimum width of a
    // content-sized field. Allow breaks so even an unspaced unit can shrink.
    // Allow 2em for a short unit like kWh. Reduce the gap next to the padded input first
    // so the unit stays the same distance from the steppers while it fits.
    // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- the unit keeps main's 14px type at both densities; only its room reads the input's text size
    denomination: cn(
      "text-sm line-clamp-1 min-w-0 py-1 wrap-anywhere whitespace-normal text-muted-foreground",
      "[--unit-space:calc(2*(var(--number-room)-var(--number-inset))-var(--number-min-ems)*var(--field-text,var(--control-text))-2em)]",
      "[--unit-ps:clamp(0px,var(--unit-space)-var(--control-px-xs),var(--control-px-xs))]",
      "[--unit-pe:clamp(0px,var(--unit-space),var(--control-px-xs))]",
      "ps-[var(--unit-ps,var(--control-px-xs))] pe-[var(--unit-pe,var(--control-px-xs))]"
    ),
    steppers: "flex h-full",
    stepper:
      "box-border flex h-full w-[max(var(--control-h-xs),24px)] shrink-0 cursor-default items-center justify-center border-0 border-s border-input bg-transparent p-0 text-foreground transition-colors disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground enabled-hover:bg-muted",
  },
  variants: {
    size: {
      default: { group: fieldSize({ size: "default" }).box() },
      sm: { group: fieldSize({ size: "sm" }).box() },
    },
    isMuted: {
      true: { group: "bg-muted" },
    },
  },
  defaultVariants: {
    size: "default",
    isMuted: false,
  },
});
