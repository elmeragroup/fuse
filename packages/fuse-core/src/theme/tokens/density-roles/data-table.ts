import type { DensityRoleModule } from "../density-role";

/** The density roles of DataTable's parts. */
export const density: DensityRoleModule = {
  order: 230,
  parts: {
    "data-table-header": "layout",
    "data-table-head-content": "layout",
    "data-table-head-label": "row",
    "data-table-body": "layout",
    "data-table-row": "layout",
    "data-table-skeleton-row": "layout",
    "data-table-empty-row": "layout",
    "data-table-text": "fixed",
    "data-table-number": "fixed",
    "data-table-currency": "fixed",
    "data-table-date": "fixed",
    "data-table-date-time": "fixed",
    "data-table-sort-button": "control",
    "data-table-resize-handle": "fixed",
    "data-table-select-all": "fixed",
    "data-table-select-row": "fixed",
    "data-table-row-actions": "control",
    "data-table-actions-header": "fixed",
    "data-table-selection-header": "fixed",
    "data-table-column-toggle": "control",
    "data-table-pagination": "layout",
    "data-table-page-status": "label",
    "data-table-page-controls": "layout",
  },
};
