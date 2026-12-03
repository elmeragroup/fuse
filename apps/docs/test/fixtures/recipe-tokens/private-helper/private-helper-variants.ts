import { tv } from "tailwind-variants/lite";

import { metricHeight } from "../styles/metrics";

function rowHeight(size: "sm" | "md" | "lg"): string {
  return metricHeight(size);
}

/** A row whose sizes come from a private helper called at module scope. */
export const rowVariants = tv({
  variants: { size: { sm: rowHeight("sm"), md: rowHeight("md") } },
});

/**
 * The large row's height, which the private helper builds only at render time.
 *
 * @returns The height class.
 */
export function largeRowHeight(): string {
  return rowHeight("lg");
}
