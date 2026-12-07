import type { DensityRoleModule } from "../density-role";

/** The density roles of Field's parts. */
export const density: DensityRoleModule = {
  order: 290,
  parts: {
    // A vertical root stacks its parts 4px apart. A horizontal one, and a responsive one past the
    // field group's md width, line the control up `--surface-gap-md` from its label. TextField's card
    // root pads as a card.
    field: "layout",
    "field[data-orientation=horizontal]": "surface",
    "field[data-orientation=responsive]": "surface",
    "field[data-variant=card]": "surface",
    "field-set": "surface",
    "field-legend": "label",
    "field-legend[data-variant=legend]": "fixed",
    "field-group": "surface",
    "field-content": "layout",
    "field-label": "label",
    "field-title": "label",
    "field-control": "control",
    "field-description": "label",
    "field-item": "layout",
    "field-separator": "fixed",
    "field-separator-content": "fixed",
    "field-error": "label",
  },
};
