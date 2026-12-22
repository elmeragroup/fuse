---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`RangeCalendar` and the calendar in `DateRangePicker` keep the day the keyboard moved to when a month changes under a resting mouse pointer. In Safari, paging by keyboard moved the open range's end to the day under the pointer, and leaving the calendar then reported that end. The Effect calendars showed the wrong end until the next key, in Chrome as well. The range follows the pointer again once it moves. A handler that called `preventBaseUIHandler()` in a day's `onPointerEnter` to stop the hover must now call it in `onPointerMove`.
