---
"@elmeragroup/fuse": patch
---

A `top` `Sheet` resting at a partial snap point now shows its corner close button. Before, the
button sat in the part of the panel above the viewport, out of sight but still in the Tab order.
It now sits 16px below the panel's visible top edge, and moves back to the corner when the sheet
opens fully. A sheet without `snapPoints` places it where it did.
