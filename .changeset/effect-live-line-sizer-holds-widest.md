---
"@elmeragroup/fuse-effect": patch
---

`LiveLineChart`'s badge column and value axis column now keep their width when a narrower label
replaces the widest one. Before, the render that first printed the narrower label left the widest
one out, so the column narrowed and the plot beside it widened until the next render. Two value
axes on the same side with different formats no longer reset each other's widest label.
