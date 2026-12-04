import type { DensityRoleModule } from "../density-role";

/** The density roles of Frame's parts. */
export const density: DensityRoleModule = {
  order: 320,
  parts: {
    frame: "surface",
    // A flush Frame drops its padding, so its own box reads no metric.
    "frame[data-layout=flush]": "layout",
    "frame-panel": "surface",
    // A panel whose only child is a Table element holds no padding.
    "frame-panel[data-sole-table=true]": "layout",
    "frame-panel-header": "surface",
    // A header that holds a Collapsible trigger hands the trigger its padding, so the trigger pads
    // the band with the large tier.
    "frame-panel-header:has(> [data-slot=collapsible-trigger])": "layout",
    "collapsible-trigger:where([data-slot=frame-panel-header] > *)": "surface",
    "frame-panel-title": "fixed",
    "frame-panel-description": "fixed",
    "frame-panel-footer": "surface",
  },
};
