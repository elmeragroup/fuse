import type { DensityRoleModule } from "../density-role";

/** The density roles of Meter's parts. */
export const density: DensityRoleModule = {
  order: 410,
  parts: {
    meter: "fixed",
    "meter-label": "fixed",
    "meter-value": "fixed",
    "meter-bar": "fixed",
    "meter-bar-fill": "fixed",
  },
};
