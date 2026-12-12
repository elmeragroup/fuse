---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `DataTableFilter` chip's Operator now stays open when applying a draft shortens the chip
on a scrolled strip. Removing a filter also works when an earlier empty chip disappears
during the press. The draft still applies on blur.
