import type { DensityRoleModule } from "../density-role";

/** The density roles of Table's parts. */
export const density: DensityRoleModule = {
  order: 590,
  parts: {
    "table-container": "layout",
    "table-viewport": "layout",
    "table-focus-indicator": "fixed",
    table: "layout",
    "table-header": "layout",
    "table-body": "layout",
    "table-footer": "layout",
    "table-row": "layout",
    "table-head": "row",
    "table-cell": "row",
    "table-caption": "fixed",
    // A caption in a framed Table or a padless panel's Table pads with the `--table-edge-px` its
    // Frame or panel sets, a surface tier.
    "table-caption:where([data-slot=frame] > [data-slot=table-container] > [data-slot=table-viewport] > table > *, [data-slot=frame] > [data-slot=collapsible] > [data-slot=collapsible-content] > [data-slot=table-container] > [data-slot=table-viewport] > table > *, [data-slot=frame-panel][data-sole-table=true] > [data-slot=table-container] > [data-slot=table-viewport] > table > *)":
      "surface",
    "vertical-table-root": "layout",
    "vertical-table": "layout",
    "vertical-table-body": "layout",
    "vertical-table-header": "fixed",
  },
};
