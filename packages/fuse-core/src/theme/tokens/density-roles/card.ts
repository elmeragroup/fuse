import type { DensityRoleModule } from "../density-role";

/** The density roles of Card's parts. */
export const density: DensityRoleModule = {
  order: 140,
  parts: {
    card: "layout",
    "card[data-direction=horizontal]": "surface",
    "card-header": "surface",
    "card-header[data-direction=horizontal]": "layout",
    "card-title": "fixed",
    "card-description": "fixed",
    "card-action": "layout",
    "card-content": "surface",
    "card-content[data-direction=horizontal]": "layout",
    "card-content:where([data-slot=card-section] > *)": "layout",
    "card-footer": "surface",
    "card-footer[data-direction=horizontal]": "layout",
    "card-tag": "fixed",
    "card-section": "surface",
    "card-section-button": "surface",
    "card-section-media": "fixed",
  },
};
