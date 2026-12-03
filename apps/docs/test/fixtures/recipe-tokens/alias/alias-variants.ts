import { metricHeight } from "../styles/metrics";

const heightFor = metricHeight;

/**
 * The height class of a size picked at render time, through a module-scope alias.
 *
 * @param size - The size.
 * @returns The height class.
 */
export function aliasHeight(size: "sm" | "lg"): string {
  return heightFor(size);
}
