---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A completed tour stays `completed` when the user replays it and leaves early with Skip, Close or Escape. It used to become `dismissed`. The end event of such a replay has a `null` status.
