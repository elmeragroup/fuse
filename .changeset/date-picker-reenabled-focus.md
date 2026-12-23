---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A calendar that is disabled while a day has focus gives focus back to that day once it is enabled again, and the page keeps its scroll position. A press outside the calendar, or focus moving to something else, while it is disabled gives that up. Before, focus stayed on the page body, for example after an app disabled an open `DatePicker` while it saved the picked day. This covers `Calendar`, `RangeCalendar` and both date pickers. The `fuse-effect` docs record that its calendars do not do this.
