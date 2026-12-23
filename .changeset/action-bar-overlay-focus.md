---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

When an action in a dialog, menu or popover rendered inside an `ActionBar` ends the selection, focus returns to the element it came from, such as a row checkbox. Before, it fell to the page. In `fuse-effect`, this fixes an action in a menu.
