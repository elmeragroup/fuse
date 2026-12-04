import type { DensityRoleModule } from "../density-role";

/** The density roles of ScrollArea's parts. */
export const density: DensityRoleModule = {
  order: 490,
  parts: {
    "scroll-area": "fixed",
    "scroll-area-viewport": "fixed",
    "scroll-area-focus-indicator": "fixed",
    "scroll-area-content": "fixed",
    "scroll-area-scrollbar": "fixed",
    "scroll-area-thumb": "fixed",
  },
};
