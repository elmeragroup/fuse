import type { DensityRoleModule } from "../density-role";

/** The density roles of Select's parts. */
export const density: DensityRoleModule = {
  order: 500,
  parts: {
    "select-trigger": "control",
    "select-value": "layout",
    "select-content": "layout",
    "select-group": "surface",
    "select-label": "row",
    "select-item": "row",
    "select-separator": "fixed",
    "select-scroll-up-button": "fixed",
    "select-scroll-down-button": "fixed",
  },
};
