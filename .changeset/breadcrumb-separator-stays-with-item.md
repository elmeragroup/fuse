---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Breadcrumb` that wraps now keeps each separator on the line of the item before it, so no line starts with a separator and no separator sits alone on a line. Each item a separator follows keeps 2rem at its end, 32px at the default text size, which the separator pulls back into, and is at most the list's width less that room. The separator's width, its end margin and the list's gap together must be at most 2rem, which the default caret meets. The list now sets the end margin of such an item and the start margin of the separator, so a consumer's margin class on those sides no longer applies; space a trail with a gap class on the list. A width class on an item, such as `max-w-40`, still applies and takes the place of the list's width less that room. A trail that fits one line, or that has no separators, keeps its layout.
