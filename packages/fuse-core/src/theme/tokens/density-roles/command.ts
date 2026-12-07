import type { DensityRoleModule } from "../density-role";

/** The density roles of Command's parts. */
export const density: DensityRoleModule = {
  order: 220,
  parts: {
    "command-trigger": "control",
    "command-content": "layout",
    "command-input": "control",
    "command-back": "control",
    "command-list": "surface",
    "command-empty": "row",
    "command-empty:empty": "layout",
    "command-status": "row",
    "command-status:empty": "layout",
    "command-group": "layout",
    "command-label": "row",
    "command-item": "row",
    "command-page-trigger": "row",
    "command-shortcut": "fixed",
    "command-footer": "row",
    "command-hint": "fixed",
  },
};
