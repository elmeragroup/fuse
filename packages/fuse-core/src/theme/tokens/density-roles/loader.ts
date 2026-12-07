import type { DensityRoleModule } from "../density-role";

/** The density roles of Loader's parts. */
export const density: DensityRoleModule = {
  order: 400,
  parts: {
    loader: "fixed",
  },
};
