---
"@elmeragroup/fuse": patch
---

A selection row with a selectable `SubSection`, and an `Input` with `filter="numeric"`, now behave
the same in a same-origin iframe as in the page. Before, a click in the row's band there toggled
nothing, and the input's `maxLength` counted the characters typed or pasted instead of the digits
kept, because each checked its node against the running window's constructors.
