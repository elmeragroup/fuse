---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Popover`, a `PopoverInfoButton` or a date picker popup taller than the room on its side now
stops at that room and scrolls its content, instead of growing the page. A `max-h-*` class on the
popup replaces the cap. Content wider than the popup that cannot narrow, such as a table, now
scrolls the popup sideways instead of running past its edge. Hold it in an element with
`overflow-x-auto` to scroll it alone. In Effect UI, the popover's popup is no longer `relative`, as
in React, so an `absolute` element in it is placed from the positioner. Hold such an element in a
`relative` element of its own.
