---
"@elmeragroup/fuse": patch
---

A `top` or `bottom` `Sheet` with `snapPoints` now rests at its snap point. Before, the panel
ignored the snap point and opened fully, so `snapPoints={[0.5, 1]}` with `defaultSnapPoint={0.5}`
showed the whole panel instead of half the viewport's height of it. The panel's transform now adds
Base UI's `--drawer-snap-point-offset` to the swipe's movement. A sheet without `snapPoints` rests
where it did.
