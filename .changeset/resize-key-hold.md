---
"@elmeragroup/fuse-effect": patch
---

The Effect `DataTable` takes every arrow key on a column's resize handle after a click on that handle, even before the click has rendered. When another column's width changed in between, one of the keys could be lost.
