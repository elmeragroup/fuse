---
"@elmeragroup/fuse": patch
---

The last call wins when an app calls `DataTableFilter`'s `edit()`, `close()` and `clear()` actions, also in one tick. `edit()` for a field without a chip closes an open value popover. It used to leave both the popover and the add menu open. `edit()` for a field without a chip and then for one with a chip in the same tick opens the second editor. It used to open nothing and ignore later calls. `close()` or `clear()` right after `edit()` leaves nothing behind. It used to make a chip's Remove leave the chip in the bar, or the next press on the Trigger open the earlier field's editor.
