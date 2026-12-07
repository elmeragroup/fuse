import type { DensityRoleModule } from "../density-role";

/** The density roles of NavigationMenu's parts. */
export const density: DensityRoleModule = {
  order: 420,
  parts: {
    "navigation-menu": "layout",
    "navigation-menu-list": "layout",
    "navigation-menu-item": "layout",
    "navigation-menu-trigger": "control",
    "navigation-menu-content": "surface",
    "navigation-menu-link": "row",
    "navigation-menu-indicator": "fixed",
    "navigation-menu-viewport": "layout",
    "navigation-menu-popup": "layout",
  },
};
