import type { DensityRoleModule } from "../density-role";

/** The density roles of Span's parts. */
export const density: DensityRoleModule = {
  order: 570,
  parts: {
    span: "body",
    "span:is([data-size=xs], [data-size=xl], [data-size='2xl'])": "fixed",
  },
};
