---
"@elmeragroup/fuse": patch
---

The `value` documentation of `DatePicker.Presets` says how to clear a preset key the app controls. Clear it when `details.reason` is not `"preset-press"`, or a double-click on a preset with a `dateValue` leaves it unchecked. In `DatePickerField` and `DateRangePickerField`, whose `onChange` takes no details, leave `value` out and the pane clears its own key.
