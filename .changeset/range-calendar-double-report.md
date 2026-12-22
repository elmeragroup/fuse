---
"@elmeragroup/fuse": patch
---

`RangeCalendar` and `DateRangePicker` report a chosen range once when the change handler moves focus out of the calendar, such as to the next field. They used to report the same range again with the reason `"focus-out"`.
