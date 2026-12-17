---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A horizontal `ToggleGroup` with `spacing` above `0` now wraps its items onto more rows when they do
not fit. Add `flex-nowrap` to the group to keep one row, such as in a strip that scrolls sideways,
and `shrink-0` to keep its width beside a shrinking sibling in a flex row. A segmented group, with
`spacing` `0`, keeps one row, and a vertical group keeps one column, even with a `flex-wrap` class.
