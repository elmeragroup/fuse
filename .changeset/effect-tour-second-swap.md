---
"@elmeragroup/fuse-effect": patch
---

A `TourPopup` stays at its step's element after the page draws that element again under the same `id`. It used to follow the first new element once, then stay where it was until something scrolled.
