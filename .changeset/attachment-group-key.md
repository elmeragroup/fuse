---
"@elmeragroup/fuse-effect": patch
---

The `AttachmentGroup` docs now explain why groups in the same component's view need distinct
keys even inside separate keyed elements. Two unkeyed groups can leave the whole view blank.
