import type { DensityRoleModule } from "../density-role";

/** The density roles of SelectionItem's parts. */
export const density: DensityRoleModule = {
  order: 510,
  parts: {
    "selection-item-control": "surface",
    "selection-item-title": "label",
    "selection-item-description": "label",
    "selection-item-sub-sections": "layout",
  },
};
