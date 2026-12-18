---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Breadcrumb` in a flex row or a `1fr` or `auto` grid track keeps a word that fits on one line, and a
sibling that can shrink gives up its room first. A word wider than the list still breaks inside
an element child of `Breadcrumb.Item`, or inside an item of text alone. Where the row or track is
narrower than the trail's longest word, add `min-w-0` to the root to let that word break across
lines instead of running past the row.
