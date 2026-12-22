---
"@elmeragroup/fuse": patch
---

`DatePicker.Presets` and `DateRangePicker.Presets` that own their value keep the checked preset when the popup closes and opens again. They used to check `defaultValue` again each time, also after a day was picked or typed. With several panes in one picker, a pressed preset now unchecks the one in another pane.
