import type { DensityRoleModule } from "../density-role";

/** The density roles of DatePicker's parts. */
export const density: DensityRoleModule = {
  order: 120,
  parts: {
    // The date pickers. The Roots only stack their parts; the group is the `field-group` box
    // (Field's row), the input row pads with the md control inset inside it, and the trigger is the
    // field's inner square. The popup drops Popover's padding, since the calendar and the preset pane
    // pad themselves; the preset pane pads with the small surface tier and each preset is a ghost sm
    // button row. The range separator is a glyph.
    "date-picker": "layout",
    "date-range-picker": "layout",
    "date-picker-input": "control",
    // The popup's time input is a DateInput box of its own: the field height and inset.
    "date-picker-time-input": "control",
    "date-picker-trigger": "control",
    "date-picker-popup": "layout",
    "date-picker-presets": "surface",
    "date-picker-preset-item": "row",
    "date-range-picker-separator": "fixed",
  },
};
