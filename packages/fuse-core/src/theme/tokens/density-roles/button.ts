import type { DensityRoleModule } from "../density-role";

/** The density roles of Button's parts. */
export const density: DensityRoleModule = {
  order: 90,
  parts: {
    button: "control",
    "button[data-size=icon-inline]": "fixed",
    "button-pending-indicator": "fixed",
  },
};
