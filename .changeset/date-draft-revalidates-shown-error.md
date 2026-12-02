---
"@elmeragroup/fuse": patch
---

While a `DateField`, `DatePickerField`, `DateRangePickerField` or a `DateInput.Root` in a `Field`
shows its own error, such as a missing value after a failed submit, typing or erasing a segment now
updates the message at once while the date stays invalid. Before, a half-typed date kept the old
message until the input lost focus. A segment that completes the date leaves the error until the
blur, so a `Field`'s `validate` can check the date first. In a required `DateRangePickerField`,
pressing Save took focus off the partial start date and lengthened its error message. The button
moved before release, so the browser dropped the click and focus stayed on Save.
