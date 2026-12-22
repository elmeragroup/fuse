---
"@elmeragroup/fuse": patch
---

`FileUpload.Dropzone` now clears its drop highlight when a drag leaves content that became another element during the drag, such as a hint that reads `useFileUpload().state.dragging`. Before, the highlight stayed after the drag ended.
