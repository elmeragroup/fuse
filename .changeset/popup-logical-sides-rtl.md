---
"@elmeragroup/fuse": patch
---

Popups on a logical side now follow `dir="rtl"`. A `Tooltip` with `side` set to `inline-start` or
`inline-end` drew its arrow on the edge away from the trigger in RTL, because the arrow sat on the
physical left or right edge. It now sits on the edge that faces the trigger in either direction.
The enter slide of `Tooltip`, `Popover`, `DropdownMenu`, `Select` and the other anchored popups
started on the wrong side in RTL for those two sides, so the popup slid toward the trigger. It now
slides in from the trigger, as it does for `left` and `right`.
