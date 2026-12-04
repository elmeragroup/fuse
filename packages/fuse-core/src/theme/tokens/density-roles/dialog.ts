import type { DensityRoleModule } from "../density-role";

/** The density roles of Dialog's parts. */
export const density: DensityRoleModule = {
  order: 250,
  parts: {
    dialog: "layout",
    "dialog-trigger": "control",
    "dialog-portal": "layout",
    "dialog-overlay": "fixed",
    "dialog-content": "surface",
    "dialog-header": "layout",
    "dialog-title": "fixed",
    "dialog-description": "fixed",
    "dialog-footer": "layout",
    "dialog-close": "control",
  },
};
