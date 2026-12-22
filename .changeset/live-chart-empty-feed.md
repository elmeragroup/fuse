---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`LiveLineChart` no longer opens its crosshair and tooltip by itself when readings return to an empty feed. If the pointer was on the plot when `data` became empty, the chart kept the pointer's place, even after the pointer had left. The readout now opens on the pointer's next move over the plot.
