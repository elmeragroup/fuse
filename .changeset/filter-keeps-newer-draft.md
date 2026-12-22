---
"@elmeragroup/fuse": patch
---

`DataTableFilter`'s text, number and date editors keep what the user typed when the app applies the previous filter late, as an app does that filters in a transition or from the URL. The late filter used to replace the newer text or number. A filter that comes from elsewhere still replaces it.
