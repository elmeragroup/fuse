---
"@elmeragroup/fuse": patch
---

The date and time segments of `DateField`, `DatePicker`, `DateRangePicker` and `DateInput` read text that arrives in one input event, such as from dictation, as one number. An inserted "2026" became the year 0002 before. `onChange` and `onValueChange` report the final value once.
