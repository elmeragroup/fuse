---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Carousel` keeps rotating after the app declines one automatic step. Before, an app that kept its `index` when the page change came with the reason `"autoplay"` never got another one, while the rotation control still offered to stop it. The carousel now asks again after each delay.
