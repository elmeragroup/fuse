import type { DensityRoleModule } from "../density-role";

/** The density roles of TimeField's parts, a fuse-effect component with no React counterpart. */
export const density: DensityRoleModule = {
  order: 1000,
  parts: {
    // The time text sits in the input's own field box, sized as Input's.
    "time-field-input": "control",
  },
};
