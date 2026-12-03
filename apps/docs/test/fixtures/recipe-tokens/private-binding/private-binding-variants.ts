import { metricHeight } from "../styles/metrics";

const md = metricHeight("md");

/**
 * The md height, which a private binding holds and only this function returns.
 *
 * @returns The height class.
 */
export function heightFor(): string {
  return md;
}
