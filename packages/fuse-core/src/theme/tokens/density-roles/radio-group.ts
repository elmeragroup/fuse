import type { DensityRoleModule } from "../density-role";

/** The density roles of RadioGroup's parts. */
export const density: DensityRoleModule = {
  order: 480,
  parts: {
    "radio-group": "surface",
    "radio-group[data-direction=vertical]:has(> [data-selection-item])": "layout",
    "radio-group-item": "fixed",
    "radio-group-indicator": "fixed",
    "radio-icon-button": "control",
    "radio-item": "surface",
  },
};
