import type { DensityRoleModule } from "../density-role";

/** The density roles of Pagination's parts. */
export const density: DensityRoleModule = {
  order: 440,
  parts: {
    pagination: "layout",
    "pagination-content": "layout",
    "pagination-item": "layout",
    "pagination-link": "control",
    "pagination-previous": "control",
    "pagination-next": "control",
    "pagination-ellipsis": "control",
  },
};
