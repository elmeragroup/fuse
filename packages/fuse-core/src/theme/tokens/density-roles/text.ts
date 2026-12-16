import type { DensityRoleModule } from "../density-role";

/** The density roles of Text's parts. */
export const density: DensityRoleModule = {
  order: 610,
  parts: {
    text: "body",
    "text:is([data-size=xs], [data-size=xl], [data-size='2xl'])": "fixed",
  },
};
