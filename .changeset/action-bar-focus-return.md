---
"@elmeragroup/fuse": patch
---

`ActionBar.Root` now returns focus to the element it came from, such as a row checkbox, after the user moved focus within a menu, dialog or popover opened from the bar. Before, focus fell to the page when the bar left.
