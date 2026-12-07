import type { DensityRoleModule } from "../density-role";

/** The density roles of NumberField's parts. */
export const density: DensityRoleModule = {
  order: 430,
  parts: {
    // Each stepper is as wide as `--control-h-xs`, floored at 24px.
    "number-field-decrement": "control",
    "number-field-increment": "control",
  },
};
