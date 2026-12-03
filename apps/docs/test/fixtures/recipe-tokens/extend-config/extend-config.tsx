import { tv } from "tailwind-variants/lite";

import { extendConfig } from "./extend-config-variants";

/** A part that builds its recipe from the config the variants module exports. */
export const extendConfigRecipe = tv(extendConfig);
