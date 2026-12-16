---
"@elmeragroup/fuse-effect": patch
---

The `Calendar` and `RangeCalendar` docs now explain that days outside the bounds stay disabled with no Fuse selection flags. A disabled range endpoint keeps the kit's `data-range-start` or `data-range-end`. For an out-of-bounds value, only the `Calendar` root takes `data-invalid`. In `RangeCalendar`, the root and each reachable day in the displayed invalid range take `data-invalid`.
