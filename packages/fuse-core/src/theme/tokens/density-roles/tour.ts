import type { DensityRoleModule } from "../density-role";

/** The density roles of Tour's parts. */
export const density: DensityRoleModule = {
  order: 690,
  parts: {
    // The popup pads with the Popover shell's surface tier; the step buttons and the close button
    // render Button. The progress is `text-xs`, and the live region is visually hidden.
    "tour-target": "layout",
    "tour-beacon": "control",
    "tour-popup": "surface",
    "tour-backdrop": "layout",
    "tour-cutout": "layout",
    "tour-ring": "layout",
    "tour-header": "layout",
    "tour-progress": "fixed",
    "tour-close": "control",
    "tour-title": "fixed",
    "tour-description": "fixed",
    "tour-footer": "layout",
    "tour-skip": "control",
    "tour-prev": "control",
    "tour-next": "control",
  },
};
