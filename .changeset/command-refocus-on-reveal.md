---
"@elmeragroup/fuse": patch
---

`Command.Input` no longer takes focus back when React's `Activity` or a `Suspense` boundary shows a palette page again. The input takes focus once, when its page comes on top.
