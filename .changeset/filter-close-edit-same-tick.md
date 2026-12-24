---
"@elmeragroup/fuse": patch
---

`DataTableFilter` opens a field's editor, with focus in it, when an app calls `actions.close()` and then `actions.edit()` in the same tick. The add menu stayed closed if code had opened it, and the value popover opened without focus in its editor.
