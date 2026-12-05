import type { DensityRoleModule } from "../density-role";

/** The density roles of DateField's parts. */
export const density: DensityRoleModule = {
  order: 130,
  parts: {
    // DateInput's segments are text runs inside the field box, whose `field-group` slot reads the
    // control metrics. At both densities a segment keeps one 2px padding, and a focusable segment
    // keeps one 24px target floor.
    "date-input-segment": "fixed",
    // fuse-effect's one text input in place of the segments: it fills the box's row and keeps the
    // segments' 2px padding at both densities.
    "date-field-input": "fixed",
  },
};
