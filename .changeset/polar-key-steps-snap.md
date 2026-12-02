---
"@elmeragroup/fuse": patch
---

A key step on a pie or radial chart now pops the next slice and its glow, scales the next ring,
dims the other slices and rings, and swaps the digits it changes in `PieChart.CenterValue`,
`PieChart.CenterShare` and `RadialChart.CenterMax`, all at once. A key step on a cartesian chart now
hides and shows the x ticks under the slot label at once. Before, these ran their transitions,
as on a pointer step. Pointer steps, data updates and the entrance still animate, also while an
item keeps keyboard focus, and a key step to a slice that prints the same number leaves the
center's count-up running.
