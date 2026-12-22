---
"@elmeragroup/fuse": patch
---

`Calendar`, `RangeCalendar` and the date pickers leave focus where the user put it. When a keyboard move to another month disabled the days or waited for them to load, the calendar took focus back once they were ready, even from a text field the user had started typing in.
