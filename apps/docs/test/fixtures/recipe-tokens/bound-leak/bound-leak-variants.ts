import { tv } from "tailwind-variants/lite";

import { metrics } from "../styles/metrics";

const sized = metrics({ size: "md" });

/** The md height, read off a private binding's slot inside the exported recipe. */
export const boundLeakVariants = tv({ base: sized.height() });

/**
 * The gap slot of the same binding, which only this function reads.
 *
 * @returns The gap class.
 */
export function gapFor(): string {
  return sized.gap();
}
