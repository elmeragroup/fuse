import type { DensityRoleModule } from "../density-role";

/** The density roles of Autocomplete's parts. */
export const density: DensityRoleModule = {
  order: 210,
  parts: {
    "autocomplete-trigger": "fixed",
    "autocomplete-clear": "control",
    "autocomplete-content": "layout",
    "autocomplete-list": "surface",
    "autocomplete-empty": "row",
    "autocomplete-empty:empty": "layout",
    "autocomplete-status": "fixed",
    "autocomplete-group": "layout",
    "autocomplete-label": "row",
    "autocomplete-item": "row",
    "autocomplete-separator": "fixed",
  },
};
