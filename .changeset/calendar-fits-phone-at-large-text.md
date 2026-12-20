---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Calendar`, a `RangeCalendar` and the calendar in a `DatePicker` or `DateRangePicker` popup now fit a phone screen at large text sizes. Each day and weekday column is at most a seventh of the window, less the calendar's padding and border and the room a popup keeps from the screen's edge, so all seven columns stay on screen without scrolling sideways. Each day stays at least 24px wide. When the next-month button no longer fits beside the month heading, it moves to a line of its own. At default text sizes the calendar keeps its size and layout.

The cap reads the window, not the calendar's parent, so it holds only for a calendar that spans the screen edge to edge, as a picker's popup does. A `Calendar` or `RangeCalendar` placed inside a page gutter at 200% text still runs past the gutter, and the page scrolls sideways.
