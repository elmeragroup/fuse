import { metricHeight } from "../styles/metrics";

function height(size: "sm" | "md"): string {
  return metricHeight(size);
}

export { height };
