import { cn } from "../../styles/cn";
import { readOnlyFillCancelClass } from "../../styles/field-box";
import { withinStateFaceControlClass } from "../../styles/state-face";
import { withinFocusRingControlClass } from "../../styles/utils";

/**
 * The chrome stripped off the embedded control. The Root draws the border, radius, shadow, rings,
 * the disabled dim and the disabled and read-only fills, so the control adds nothing but its own
 * box. The focus-visible and state-face neutralizations come from the shared within
 * adapters, never a local literal.
 */
export const inputGroupControlClass = cn(
  "min-w-[min(var(--input-group-min),100%)] flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 disabled:bg-transparent",
  readOnlyFillCancelClass,
  withinFocusRingControlClass,
  withinStateFaceControlClass
);

/** The control chrome of an `<input>` in the group, which the field box's height never overflows. */
export const inputGroupInputControlClass = cn(
  inputGroupControlClass,
  // Once the box can grow, max-h-full no longer subtracts its two 1px borders.
  "max-h-full group-has-[>[data-align^=inline]>:not(:is(svg,[data-slot=input-group-text],[data-slot=field-description]):only-child)]/input-group:h-[calc(var(--field-h,var(--control-h-md))-2px)]"
);
