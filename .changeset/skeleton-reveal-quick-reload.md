---
"@elmeragroup/fuse-effect": patch
---

The Effect `SkeletonReveal` no longer leaves its skeleton on the page below the content, or skips `onReveal`, when `loading` ends almost at once after a reload, as when a cache answers. The skeleton now goes as the content comes in, and `onReveal` runs once.
