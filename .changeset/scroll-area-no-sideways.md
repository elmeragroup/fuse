---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A vertical ScrollArea no longer scrolls sideways. A child wider than the area, such as a wide image or a long unbroken word, used to let a trackpad or a sideways wheel scroll it with no scrollbar to show it. The viewport now clips that child, and the area stays at its start when focus lands on a control past its edge, which used to scroll it sideways with no way back. A viewport composed without a horizontal scrollbar still clips the child, but focus can still move it sideways. A viewport scrolls sideways only beside a horizontal scrollbar, such as a `ScrollArea.Bar`, as in a horizontal area, a two-axis composition or an Attachment group.
