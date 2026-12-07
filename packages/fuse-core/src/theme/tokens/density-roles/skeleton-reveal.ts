import type { DensityRoleModule } from "../density-role";

/** The density roles of SkeletonReveal's parts. */
export const density: DensityRoleModule = {
  order: 555,
  parts: {
    "skeleton-reveal": "layout",
    "skeleton-reveal-label": "fixed",
    "skeleton-reveal-content": "layout",
    "skeleton-reveal-fieldset": "layout",
    "skeleton-reveal-skeleton": "layout",
    "skeleton-reveal-ghost": "layout",
    "skeleton-reveal-bones": "layout",
    "skeleton-reveal-bone": "fixed",
  },
};
