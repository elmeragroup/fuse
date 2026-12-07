import type { DensityRoleModule } from "../density-role";

/** The density roles of DescriptionList's parts. */
export const density: DensityRoleModule = {
  order: 240,
  parts: {
    "description-list": "layout",
    "description-list-heading": "fixed",
    "description-list-content": "layout",
    "description-list-content[data-layout=inline]": "surface",
    "description-list-item": "layout",
    "description-list-item:where([data-layout=inline] > *)": "surface",
    "description-list-term": "row",
    "description-list-term:where([data-layout=inline] > * > *)": "layout",
    "description-list-details": "row",
    "description-list-details:where([data-layout=inline] > * > *)": "layout",
  },
};
