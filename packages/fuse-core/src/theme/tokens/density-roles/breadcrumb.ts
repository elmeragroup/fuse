import type { DensityRoleModule } from "../density-role";

/** The density roles of Breadcrumb's parts. */
export const density: DensityRoleModule = {
  order: 80,
  parts: {
    breadcrumb: "fixed",
    "breadcrumb-list": "fixed",
    "breadcrumb-item": "fixed",
    "breadcrumb-link": "fixed",
    "breadcrumb-page": "fixed",
    "breadcrumb-separator": "fixed",
    "breadcrumb-ellipsis": "fixed",
  },
};
