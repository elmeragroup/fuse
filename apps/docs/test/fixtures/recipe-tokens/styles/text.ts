import { tv } from "./merge-tv";

/** A shared text recipe whose size row sets a line height its `leading` axis replaces. */
export const textRecipe = tv({
  variants: {
    size: { sm: "p-(--t-sm) leading-(--t-lead-sm)" },
    leading: { snug: "leading-(--t-snug)" },
  },
});
