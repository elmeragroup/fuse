---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Tour` follows the new element when the page replaces the shown step's element, as content that loads again does. The popup, spotlight and ring stayed at the old element's place before, also while the page scrolled. In `fuse-effect` this happened to a plain `data-tour-step` element with no `id` or a new one, and the popup of a replaced `TourTarget` stood in the corner until the page scrolled.
