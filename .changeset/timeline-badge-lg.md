---
"@elmeragroup/fuse": minor
---

`Timeline.Badge` now takes `size="lg"`, a 30px badge. An `lg` badge makes its `Timeline.Badges` row
30px tall, and the row's other badges center on it, a label that wraps by its first line. In a row
before the `Timeline.Title` it makes every row there 30px tall and raises the Item's leading line to
30px, so in a vertical or wide alternate list the mark centers on the first row. Where a narrow
alternate list stacks the Item's date above its body, the mark stays on the date. Before, `size`
took only `sm` and `default`.

An `sm` badge whose label wraps now keeps its first line on the row's center too, 1px lower than
before.
