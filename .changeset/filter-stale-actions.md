---
"@elmeragroup/fuse": patch
---

`actions.remove` and `actions.edit` from `useDataTableFilter` now work from a callback made before the filter was applied, such as a toast's Undo. Before, `remove` and an option field's `edit` did nothing, and `edit` on a text, number or date field opened the add menu instead of the chip's editor.
