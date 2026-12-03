import { tv } from "tailwind-variants/lite";

import { insetClasses } from "../styles/inset";

/** A boolean axis with only its `false` arm, and a compound variant on `true`. */
export const booleanVariants = tv({
  variants: { inset: { false: insetClasses.flush } },
  compoundVariants: [{ inset: true, class: insetClasses.inset }],
});
