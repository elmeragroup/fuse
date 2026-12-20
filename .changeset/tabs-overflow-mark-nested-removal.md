---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Tabs list now drops its overflow mark, `data-has-overflow-x`, when tabs inside a wrapper element leave and the rest fit. A full-width list with its tabs in a `display: contents` element used to keep the mark, and with it `overflow-x: scroll` and, where the scrollbar takes room, an empty scrollbar track.
