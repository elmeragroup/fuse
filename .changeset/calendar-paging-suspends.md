---
"@elmeragroup/fuse": patch
---

A calendar inside a `Suspense` boundary keeps keyboard focus when a key pages to a month that suspends. Once the month shows, focus is on the day the key moved to. Before, focus stayed on the page body. `RangeCalendar` and the calendars in the date pickers do the same.
