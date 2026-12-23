---
"@elmeragroup/fuse": patch
---

`DatePicker` and `DateRangePicker` no longer return focus to an old segment after the app ignored an open request. When the app later opens the popup with its own button, closing it no longer moves focus to the segment that asked before.
