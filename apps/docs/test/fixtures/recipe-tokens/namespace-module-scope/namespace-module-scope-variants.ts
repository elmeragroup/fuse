import { tv } from "tailwind-variants/lite";

import * as metrics from "../styles/metrics";

/** The md height, called through a namespace at module scope. */
export const namespaceVariants = tv({ base: metrics.metricHeight("md") });
