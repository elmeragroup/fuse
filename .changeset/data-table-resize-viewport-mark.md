---
"@elmeragroup/fuse": patch
---

During a resize drag on a weighted `DataTable`, the table's viewport now carries `data-resizing`
as well as the table, and the weighted table styles read the mark on the viewport. Before, they
read it on a table that was the viewport's direct child, so an element between the two kept a host
that sizes to its content from growing with the dragged table.
