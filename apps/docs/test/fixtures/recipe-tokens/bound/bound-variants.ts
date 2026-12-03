import { tv } from "tailwind-variants/lite";

import { metrics } from "../styles/metrics";

const sized = metrics({ size: "md" });

/** The md height, read off a private binding's slot inside the exported recipe. */
export const boundVariants = tv({ base: sized.height() });
