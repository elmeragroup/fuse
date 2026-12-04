import type { DensityRoleModule } from "../density-role";

/** The density roles of DropdownMenu's parts. */
export const density: DensityRoleModule = {
  order: 260,
  parts: {
    "dropdown-menu-trigger": "control",
    "dropdown-menu-portal": "layout",
    "dropdown-menu-content": "surface",
    "dropdown-menu-sub-content": "surface",
    "dropdown-menu-group": "layout",
    "dropdown-menu-label": "row",
    "dropdown-menu-item": "row",
    "dropdown-menu-link-item": "row",
    "dropdown-menu-checkbox-item": "row",
    "dropdown-menu-checkbox-item-indicator": "fixed",
    "dropdown-menu-radio-group": "layout",
    "dropdown-menu-radio-item": "row",
    "dropdown-menu-radio-item-indicator": "fixed",
    "dropdown-menu-separator": "fixed",
    "dropdown-menu-shortcut": "fixed",
    "dropdown-menu-sub-trigger": "row",
  },
};
