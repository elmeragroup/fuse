import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { numberFieldGroupClass } from "@elmeragroup/fuse-core/styles/field-box";
import { fieldEntryClass, fieldSize } from "@elmeragroup/fuse-core/styles/field-size";
import { withinStateFaceControlClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { withinFocusRingControlClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * The module-private recipe for NumberField's control. It is not exported from
 * `@elmeragroup/fuse/number-field`.
 *
 * - `group` is the field box around the input, the denomination and the steppers. `size` writes
 *   the field size on it through `field-size.ts`, `"default"` the md control size and `"sm"` the sm
 *   one, and the box reads its height from it. `isMuted` gives it the muted fill of a disabled or
 *   read-only field.
 * - `input` fills the group's height and the width the denomination and steppers leave, with the
 *   field's inset and text-entry type.
 * - `denomination` is the muted unit suffix between the input and the steppers, inset by the xs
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
    group: numberFieldGroupClass,
    input: cn(
      "box-border h-full w-full min-w-0 flex-1 border-0 bg-transparent py-0 tabular-nums",
      fieldEntryClass,
      withinFocusRingControlClass,
      withinStateFaceControlClass
    ),
    // The xs control inset, so the unit keeps its distance from the value and the steppers at
    // both densities.
    denomination: "text-sm px-(--control-px-xs) py-1 text-muted-foreground",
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
