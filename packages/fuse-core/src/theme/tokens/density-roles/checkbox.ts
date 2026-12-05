import type { DensityRoleModule } from "../density-role";

/** The density roles of Checkbox's parts. */
export const density: DensityRoleModule = {
  order: 170,
  parts: {
    checkbox: "fixed",
    "checkbox-indicator": "fixed",
    "checkbox-group": "surface",
    "checkbox-group[data-direction=vertical]:has(> [data-selection-item])": "layout",
    "checkbox-item": "surface",
  },
};
