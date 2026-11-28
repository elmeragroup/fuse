---
"@elmeragroup/fuse": patch
---

An `AlertDialog` now stays open while its Content's `isPerformingAction` is set. Escape and Cancel
no longer close it, `AlertDialog.Root` does not call `onOpenChange` for them, and Cancel is
disabled and stays focusable, as the pending action button does. Before, either one closed the dialog
while the action kept running, so its result showed after the dialog had gone. To close the dialog
while the action runs, set a controlled `open` to `false` or call `close()` on `actionsRef`.
