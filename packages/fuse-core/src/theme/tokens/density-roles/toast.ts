import type { DensityRoleModule } from "../density-role";

/** The density roles of Toast's parts. */
export const density: DensityRoleModule = {
  order: 640,
  parts: {
    "toast-viewport": "layout",
    "toast-root": "surface",
    "toast-content": "layout",
    "toast-title": "fixed",
    "toast-description": "fixed",
    "toast-action": "control",
    "toast-close": "control",
  },
};
