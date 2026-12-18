---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

In bar, line, area and scatter charts, on an axis with `tick="dot"` too, an x tick label wider than its axis now ends in an ellipsis inside the axis instead of running past the chart. On LiveLineChart's time axis such a label ends in an ellipsis at the axis's width. Under horizontal bars the category column takes at most 40% of the chart, and longer category labels end in an ellipsis, so the bars and the value axis keep the rest. Outside LiveLineChart, a chart tooltip is never wider than the viewport less 8 px on each side, so it no longer runs off screen or scrolls the page sideways. Its labels wrap at spaces inside it, and a row too wide for the tooltip moves its value under its series name. Every chart table's header cells wrap at spaces, so a phone shows the first values without scrolling sideways. In Fuse for React, a `Chart.TableColumn` header that must stay on one line takes `whitespace-nowrap!` in `className`. The table and tooltip still print every label in full.
