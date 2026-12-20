---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Sheet.Body` and the `ListDetail` pane in the split layout are now Tab stops while their content
overflows, so a keyboard user can reach them and scroll them with Page Down and the arrow keys, in
WebKit as well as Chromium. So is the sheet panel's column while it scrolls at a small snap point.
A focused body or column draws the focus ring inside its edges. A body, column or pane whose
content fits adds no stop, and the pane still takes focus when the detail opens.
