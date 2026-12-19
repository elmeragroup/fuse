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
scroll to keep it. A part in the popup keeps its own height under the cap, and the parts of a popup
made `flex-row` shrink as in any row. A part that scrolls on its own in a popup with a `max-h-*` class, such as one with `min-h-0 overflow-y-auto`, now keeps its full height too, so the whole popup scrolls. Give that part `shrink`, or `flex-shrink: 1` in your own CSS, to scroll it alone as before. A direction class under a breakpoint, such as `sm:flex-row`,
keeps the parts of that row from shrinking, so such a popup takes `*:shrink` under the same
breakpoint, such as `sm:*:shrink`, beside it. The arrow is drawn beside the popup, so the scroll never
clips it, and carries `data-slot="popover-arrow"`. In Effect UI, a control that takes focus as the
popup opens scrolls into view once the popup has its cap. A consumer who composes the parts draws
`parts.arrow` beside `parts.popup` to get the cap; a popup that holds its arrow keeps its earlier
box, with no cap and the arrow on its edge.
