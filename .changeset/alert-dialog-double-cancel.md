---
"@elmeragroup/fuse": patch
---

`AlertDialog` no longer calls `onCancel` for a press on Cancel while the dialog closes. A double click on Cancel called it twice, and a press on Cancel right after an action that closed the dialog called it too.
