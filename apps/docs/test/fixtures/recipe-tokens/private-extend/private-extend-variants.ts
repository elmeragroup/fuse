import { tv } from "tailwind-variants/lite";

import { metrics } from "../styles/metrics";

const base = tv({ extend: metrics, variants: {} });

/**
 * One size's height, from a recipe the module keeps private and calls only at render time.
 *
 * @param size - The size.
 * @returns The height class.
 */
export function heightFor(size: "xs" | "sm" | "md" | "lg"): string {
  return base({ size }).height();
}
