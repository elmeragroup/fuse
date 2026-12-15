---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

**Breaking:** Bars no longer draw on a linear x axis, `xScale="linear"`. Every bar form throws a
`ChartCompositionError` with the rule `bar-on-linear-axis`, in every build: a plain bar, a bar in a
group and a stacked bar. The linear axis stays for lines and areas, with the same props and types.

A linear axis gives each row a position but no band. The old layout based every bar's width on the
smallest gap between neighboring x values and clipped bars at the plot's edges.

- For bars, use a band axis: the default `xScale="band"` over a string column or a time axis.
- For readings at unevenly spaced numbers, keep the linear axis and draw a line or an area, with
  dots to mark the plotted readings.
