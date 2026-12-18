---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The pill of `Chart.SlotLabel` in React and `chart.slotLabel` in Effect UI no longer scrolls the page sideways. On a narrow bar, line or area chart, or at a large text size, the pill could reach past the chart and scroll the page. The pill now stays within the plot and the value axis beside it. A label that fits the plot shows whole, in the same place as before. A wider label starts at the plot's left edge and shows whole where a value axis right of the plot leaves room. That axis is a `Chart.YAxis` with `side="end"` in React, a `chart.yAxis({ side: "end" })` in Effect UI, or a start-side value axis in a right-to-left chart. A label wider than that room is cut at the room's right edge. Below Chrome 120 a label wider than the plot is always cut at the plot's right edge.
