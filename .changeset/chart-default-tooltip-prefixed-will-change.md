---
"@elmeragroup/fuse": patch
---

A default chart tooltip now opens for a fixed plot whose wrapper has a `will-change` hint for a property the browser lacks, such as `-webkit-backdrop-filter` in Chromium. Fuse no longer counts that wrapper as one that clips the plot.
