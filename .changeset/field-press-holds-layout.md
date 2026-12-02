---
"@elmeragroup/fuse": patch
---

A click on a button below a field no longer gets lost when the press blurs the field and its error message appears, grows or shrinks. From the press until its click, the field keeps the height it had, so the button stays under the pointer. This covers every labeled field, a `Field.Root` you compose yourself, and `DateRangePickerField`, also while focus is in a date picker's calendar.
