---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A word wider than its part, such as an ID or a URL, now breaks inside `Frame.Panel`, `Frame.Title`, `Frame.Description` and `Frame.Footer` in every layout. A component nested in a panel or the footer, such as an `Item`, keeps its words whole unless one is wider than its line. In a `min-content` grid track, an unbroken word in a nested element, such as a `p`, can still widen the Frame. As a grid or flex item, a Frame, or a `Frame.Panel` outside one, can now shrink below its content's width, so add `min-w-min` to the one that holds content of a fixed width, such as a canvas or a chart.
