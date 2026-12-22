---
"@elmeragroup/fuse": patch
---

`DataTable.Pagination` now shows the last page when a known total shrinks below the table's page index. It used to read "Page 6 of 2", with Last disabled and Previous going to page 5. Now it reads "Page 2 of 2", Previous goes to page 1, and Last moves the table to page 2. `formatStatus` gets the last page too. The pagination never moves the page index on its own.
