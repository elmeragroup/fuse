---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A segmented `ToggleGroup`, with `spacing` `0`, and a horizontal `ButtonGroup` round and border their
outer ends right to left. Their first item, the rightmost, rounds its right corners, and their
last item rounds its left corners and keeps its left border. Each child rounds by its own text
direction, so left to right nothing changes except for a child with its own right-to-left `dir`,
which now rounds as it would in a right-to-left group.
