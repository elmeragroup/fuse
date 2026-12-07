import type { DensityRoleModule } from "../density-role";

/** The density roles of Carousel's parts. */
export const density: DensityRoleModule = {
  order: 150,
  parts: {
    carousel: "surface",
    "carousel-viewport": "layout",
    "carousel-slide": "layout",
    "carousel-controls": "surface",
    "carousel-previous": "control",
    "carousel-next": "control",
    "carousel-autoplay": "control",
    // The dots and their 24px targets keep one size at both densities, as the design draws them.
    "carousel-indicators": "fixed",
    "carousel-indicator": "fixed",
    "carousel-status": "label",
  },
};
