---
"@elmeragroup/fuse": patch
---

`DataTable.Pagination`'s docs now say what a page-size pick does: TanStack's `setPageSize` keeps the
page's top row in view and moves the page index to the page that holds it. Before, they said the
pick kept the page index.
