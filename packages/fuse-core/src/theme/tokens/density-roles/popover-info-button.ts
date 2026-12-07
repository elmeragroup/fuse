import type { DensityRoleModule } from "../density-role";

/** The density roles of PopoverInfoButton's parts. */
export const density: DensityRoleModule = {
  order: 470,
  parts: {
    // Steps its blocks by `--surface-gap-sm` through their own top margins, so the body itself
    // reads no metric.
    "popover-info-button-body": "layout",
  },
};
