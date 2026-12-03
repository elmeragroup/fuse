import { tv } from "tailwind-variants/lite";

import { metricHeight } from "../styles/metrics";

/** The md height, called at module scope. */
export const shadowedVariants = tv({ base: metricHeight("md") });

/**
 * Applies a caller's own height function, whose parameter shares the import's name.
 *
 * @param metricHeight - The caller's height function.
 * @returns The class it returns for `sm`.
 */
export function applyHeight(metricHeight: (size: "sm") => string): string {
  return metricHeight("sm");
}
