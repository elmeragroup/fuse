---
"@elmeragroup/fuse": patch
---

A `Carousel` that the user stopped, or that keyboard focus stopped, stays stopped when an `Activity` or a Suspense boundary hides it and shows it again. Before, its rotation started again by itself. Rotation that the user started with the control also keeps running.
