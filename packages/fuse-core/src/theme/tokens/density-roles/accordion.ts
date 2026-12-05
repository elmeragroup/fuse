import type { DensityRoleModule } from "../density-role";

/** The density roles of Accordion's parts. */
export const density: DensityRoleModule = {
  order: 10,
  parts: {
    accordion: "layout",
    "accordion-item": "surface",
    "accordion-header": "layout",
    "accordion-trigger": "layout",
    "accordion-indicator": "fixed",
    "accordion-content": "layout",
  },
};
