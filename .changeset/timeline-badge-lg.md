---
"@elmeragroup/fuse": minor
---

`Timeline.Badge` now takes `size="lg"`, a 30px badge. An `lg` badge makes its `Timeline.Badges` row
30px tall, and the row's other badges center on it, a label that wraps by its first line. In the row
that leads an Item's `Timeline.Content` it also raises the Item's leading line to 30px, so in a
vertical or wide alternate list the mark centers on the row. Where a narrow alternate list stacks
the Item's date above its body, the mark stays on the date. Before, `size` took only `sm` and
`default`.
