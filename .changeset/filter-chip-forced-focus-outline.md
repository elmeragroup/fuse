---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

In forced-colors mode, a focused `DataTableFilter` chip segment's outline shows whole. It drew 2px out from the segment, and the chip strip, which scrolls, cut 1px off its top and bottom and more at the strip's ends. The outline now sits at the segment's edge, as a `NavigationMenu` bar item's does.
