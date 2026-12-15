---
"@elmeragroup/fuse-effect": patch
---

A `Collapsible` or `Accordion` panel with `hiddenUntilFound` now stays shown after a find-in-page
match opens it. On a busy page, the Effect UI kit could hide the panel again after the open had
rendered, which left the panel hidden while its trigger read expanded.
