---
"@elmeragroup/fuse": patch
---

In a same-origin iframe, a mouse or pen click from another pointer no longer ends the layout hold
of a press on a `DataTableFilter` chip strip or of a press outside a focused field. Before, Fuse
checked the click against the page's `PointerEvent` instead of the frame's, and so skipped the
pointer id check.
