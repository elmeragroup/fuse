import type { DensityRoleModule } from "../density-role";

/** The density roles of Toolbar's parts. */
export const density: DensityRoleModule = {
  order: 670,
  parts: {
    // The bar pads and spaces its items by a fixed 4px. An item renders the control that gives it
    // its look, such as a Button or an Input, and reads that control's metrics.
    toolbar: "layout",
    "toolbar-group": "layout",
    "toolbar-button": "control",
    "toolbar-link": "control",
    "toolbar-input": "control",
    "toolbar-separator": "fixed",
  },
};
