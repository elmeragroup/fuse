import type { DensityRoleModule } from "../density-role";

/** The density roles of ActionBar's parts. */
export const density: DensityRoleModule = {
  order: 20,
  parts: {
    // The bar is Toolbar's bar, with its fixed 4px padding and gap; Clear and the buttons render
    // Button and read its control metrics. The count is `text-xs`; the live region is visually hidden.
    // fuse-effect draws the live region and the positioner in one `display: contents` region.
    "action-bar-region": "layout",
    "action-bar-positioner": "layout",
    "action-bar": "layout",
    "action-bar-status": "fixed",
    "action-bar-count": "fixed",
    "action-bar-clear": "control",
    "action-bar-button": "control",
    "action-bar-button-label": "layout",
    "action-bar-separator": "fixed",
  },
};
