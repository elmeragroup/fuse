import { tv } from "tailwind-variants/lite";

/** A shared size recipe: one height row per size, and a gap slot no widget here reads. */
export const metrics = tv({
  slots: { height: "", gap: "gap-(--m-gap)" },
  variants: {
    size: {
      xs: { height: "h-(--m-h-xs)" },
      sm: { height: "h-(--m-h-sm)" },
      md: { height: "h-(--m-h-md)" },
      lg: { height: "h-(--m-h-lg)" },
    },
  },
});

/**
 * One size's height class.
 *
 * @param size - The size.
 * @returns The height class.
 */
export function metricHeight(size: "xs" | "sm" | "md" | "lg"): string {
  return metrics({ size }).height();
}
