import type { DensityRoleModule } from "../density-role";

/** The density roles of Popover's parts. */
export const density: DensityRoleModule = {
  order: 460,
  parts: {
    "popover-trigger": "control",
    "popover-trigger[data-size=icon-inline]": "fixed",
    "popover-content": "surface",
    "popover-header": "layout",
    "popover-title": "fixed",
    "popover-description": "fixed",
    "popover-arrow": "fixed",
  },
};
