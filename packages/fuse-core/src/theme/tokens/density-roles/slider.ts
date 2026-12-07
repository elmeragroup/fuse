import type { DensityRoleModule } from "../density-role";

/** The density roles of Slider's parts. */
export const density: DensityRoleModule = {
  order: 560,
  parts: {
    slider: "layout",
    "slider-control": "control",
    "slider-track": "fixed",
    "slider-indicator": "fixed",
    "slider-thumb": "fixed",
    "slider-value": "label",
  },
};
