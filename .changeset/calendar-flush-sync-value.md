---
"@elmeragroup/fuse": patch
---

A controlled `Calendar` or `RangeCalendar` shows the value its parent sets with `flushSync` in `onVisibleRangeChange`. Before, the calendar changed months but showed no selection. The calendars in the date pickers do the same.
