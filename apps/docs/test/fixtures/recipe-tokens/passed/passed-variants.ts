import { metricHeight } from "../styles/metrics";

const SIZES = ["sm", "lg"] as const;

/**
 * The height class of each size, with the builder passed to `map` as a value.
 *
 * @returns The height classes.
 */
export function passedHeights(): readonly string[] {
  return SIZES.map(metricHeight);
}
