---
"@elmeragroup/fuse": patch
---

`DataTableFilter`'s add menu and value popover move to another `DataTableFilter.Bar` when the bar they opened from unmounts, such as a phone bar that replaces a desktop bar on resize. They jumped to the corner of the page, and focus was lost when they closed.
