import type { DensityRoleModule } from "../density-role";

/** The density roles of Tabs's parts. */
export const density: DensityRoleModule = {
  order: 600,
  parts: {
    tabs: "layout",
    "tabs-list": "control",
    "tabs-list[data-orientation=vertical]": "layout",
    "tabs-trigger": "control",
    "tabs-content": "layout",
  },
};
