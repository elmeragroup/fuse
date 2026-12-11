---
"@elmeragroup/fuse": patch
---

A chart's current option enters the tab order once the browser measures and draws the plot. Before,
the server wrote it with `tabindex="0"`, so Tab could land on a plot whose keys did nothing until
the chart had hydrated and measured it. This covers `Chart.Root` and the pie, radial, radar, clock,
scatter and live line charts.
