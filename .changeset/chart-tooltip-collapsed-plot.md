---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A vertical cartesian chart whose open tooltip rests over its marks, as under the default `anchor`, no longer throws when its plot shows at no width or height. That happens under a `scaleX(0)` transform on a collapsing pane. It also happens when the drawn plot lags a layout that shrank, as in the 1 × 1 viewport a full-page screenshot can pass through. While the plot has no size, the popup waits above it, as under `anchor="top"`. It returns to its place at the tooltip's next measure, such as a step, a scroll or a resize.
