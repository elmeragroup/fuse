import { tv } from "../styles/merge-tv";
import { textRecipe } from "../styles/text";

/** A recipe that always sets `leading`, with its `tv()` options asserted `as const`. */
export const inlineTextVariants = tv({
  extend: textRecipe,
  variants: {},
  defaultVariants: { leading: "snug" },
} as const);
