---
"@elmeragroup/fuse-effect": patch
---

A chart's current option enters the tab order once the browser measures and draws the plot, as in
React Fuse. Before, the server HTML wrote it with `tabindex="0"`, so Tab could land on a plot whose
keys did nothing until the client adopted the page and measured it. This covers the cartesian, pie,
radial, radar, clock, scatter and live line charts.
