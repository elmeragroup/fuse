import type { DensityRoleModule } from "../density-role";

/** The density roles of Collapsible's parts. */
export const density: DensityRoleModule = {
  order: 190,
  parts: {
    collapsible: "fixed",
    "collapsible-trigger": "fixed",
    "collapsible-content": "fixed",
  },
};
