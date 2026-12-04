import type { DensityRoleModule } from "../density-role";

/** The density roles of Sheet's parts. */
export const density: DensityRoleModule = {
  order: 530,
  parts: {
    "sheet-trigger": "control",
    "sheet-portal": "layout",
    "sheet-overlay": "fixed",
    "sheet-viewport": "layout",
    "sheet-content": "layout",
    "sheet-content-inner": "surface",
    "sheet-header": "surface",
    "sheet-title": "fixed",
    "sheet-description": "fixed",
    "sheet-body": "surface",
    "sheet-footer": "surface",
    "sheet-close": "control",
  },
};
