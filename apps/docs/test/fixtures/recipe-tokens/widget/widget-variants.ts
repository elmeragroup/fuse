import { tv } from "tailwind-variants/lite";

import { metricHeight } from "../styles/metrics";

/** The widget's two sizes, each the shared height of one row, called at module scope. */
export const widgetVariants = tv({
  variants: { size: { sm: metricHeight("sm"), default: metricHeight("md") } },
  defaultVariants: { size: "default" },
});
