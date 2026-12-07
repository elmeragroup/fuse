import type { DensityRoleModule } from "../density-role";

/** The density roles of Avatar's parts. */
export const density: DensityRoleModule = {
  order: 60,
  parts: {
    avatar: "fixed",
    "avatar-image": "fixed",
    "avatar-fallback": "fixed",
    "avatar-group": "fixed",
  },
};
