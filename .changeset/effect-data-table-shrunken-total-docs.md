---
"@elmeragroup/fuse-effect": patch
---

The docs of the `data-table` module now say how React Fuse's pagination shows a total that shrank below the page index: as the last page, like this package. The docs of `total` now ask you to keep passing the last known total while a page loads, because a count of zero reads as one empty page. Behavior is unchanged.
