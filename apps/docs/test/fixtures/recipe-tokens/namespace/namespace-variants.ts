import * as metrics from "../styles/metrics";

/**
 * The height class of a size picked at render time.
 *
 * @param size - The size.
 * @returns The height class.
 */
export function namespaceHeight(size: "sm" | "md"): string {
  return metrics.metricHeight(size);
}
