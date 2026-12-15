---
"@elmeragroup/fuse-effect": patch
---

A horizontal Slider now fills the correct part of its track in a right-to-left layout. Before, the
fill was shifted past the right edge and clipped, so low values looked empty. The indicator no
longer gives the track a height. If you restyled the track to take its height from the indicator,
give the track a height of its own.
