import type { DensityRoleModule } from "../density-role";

/** The density roles of Combobox's parts. */
export const density: DensityRoleModule = {
  order: 200,
  parts: {
    "combobox-value": "layout",
    "combobox-trigger": "fixed",
    "combobox-clear": "control",
    "combobox-content": "layout",
    "combobox-list": "surface",
    "combobox-collection": "layout",
    "combobox-empty": "row",
    "combobox-group": "layout",
    "combobox-label": "row",
    "combobox-item": "row",
    "combobox-separator": "fixed",
    "combobox-chips": "control",
    "combobox-chip": "fixed",
    "combobox-chip-label": "layout",
    "combobox-chip-remove": "fixed",
    "combobox-chip-input": "layout",
    "input-group-button": "control",
  },
};
