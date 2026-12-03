---
"@elmeragroup/fuse": patch
---

`DataTable.ResizeHandle` in a column 24px wide now takes presses across its whole 24px target, up to
the column boundary, in the headers that `DataTable.Header` and `DataTable.Content` render. Before,
the header cell's clip cut 2px off it.
