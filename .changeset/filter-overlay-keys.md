---
"@elmeragroup/fuse-effect": patch
---

`DataTableFilter` moves between its add menu and a chip's value popover without a stray overlay. A press on a chip's Value while the add menu is open, or `EditRequested` for a field with a chip, opens the popover under that chip, where it used to open away from it. A press on the Trigger while a value popover is open, or `EditRequested` for a field without a chip, opens the add menu, where it used to close both.
