import type { DensityRoleModule } from "../density-role";

/** The density roles of InputGroup's parts. */
export const density: DensityRoleModule = {
  order: 350,
  parts: {
    "input-group": "control",
    "input-group:is(:has(> textarea), :has(> [data-align^=block]))": "layout",
    "input-group-addon": "control",
    "input-group-text": "control",
    "input-group-control": "control",
  },
};
