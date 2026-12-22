---
"@elmeragroup/fuse": patch
---

`DataTableFilter`'s value popover stays open when the user unticks a filter's last values quickly and the app applies filters late, as an app does that filters in a transition or from the URL. It used to close once the late filters landed, and focus moved to the next chip.
