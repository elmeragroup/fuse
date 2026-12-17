---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Popover`, a `PopoverInfoButton` or a date picker popup taller than the room on its side now
stops at that room and scrolls its content, instead of growing the page. A `max-h-*` class on a
`Popover` or date picker popup replaces the cap; `PopoverInfoButton` takes no popup class. Such a
popup taller than the room above and below its trigger opens beside it, unless
`collisionAvoidance` keeps its side. Content wider than the popup that cannot narrow, such as a
table, now scrolls the popup sideways instead of running past its edge. Hold it in an element with
`overflow-x-auto` to scroll it alone. The popup is `relative` in both renderers, so an `absolute`
element in it, such as an `sr-only` span, scrolls with it. The scroll cuts a child's shadow, ring
or outline that lies past the popup's box; add `overflow-visible` to a popup that never needs to
scroll to keep it. The arrow is drawn beside the popup, so the scroll never clips it, and carries
`data-slot="popover-arrow"`.
