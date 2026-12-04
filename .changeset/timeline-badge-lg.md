---
"@elmeragroup/fuse": minor
---

`Timeline.Badge` now takes `size="lg"`, a 30px badge. An `lg` badge in the Badges row that leads
an Item's `Timeline.Content` makes every line of that row 30px tall, and the Item's mark and the
row's other badges center on it. An `lg` badge in a row after the `Timeline.Title`, or one that is
`hidden`, leaves the leading line at the title's 22px. Before, `size` took only `sm` and `default`.
