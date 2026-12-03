---
"@elmeragroup/fuse": patch
---

`DataTable.Body` now accepts TanStack tables that use stateful features such as `columnSizingFeature`
or `rowSortingFeature` without `rowPaginationFeature`. `DataTable.ResizeHandle` now accepts an adapter
header whose column definition only sets `size`.
