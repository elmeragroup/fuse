import type { DensityRoleModule } from "../density-role";

/** The density roles of Empty's parts. */
export const density: DensityRoleModule = {
  order: 280,
  parts: {
    empty: "surface",
    "empty-header": "layout",
    "empty-media": "fixed",
    "empty-title": "fixed",
    "empty-description": "fixed",
    "empty-content": "layout",
  },
};
