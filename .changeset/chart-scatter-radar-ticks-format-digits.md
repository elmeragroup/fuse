---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Scatter and radar charts now step their value domains no finer than their format prints. A scatter chart's x domain steps no finer than Root's `xFormat` and its y domain no finer than `valueFormat`. Without Root's `max`, a radar's radius steps no finer than its first series' `format`. A narrow extent widens by whole steps of the format, so a scatter y extent of 0.2 to 0.9 at whole kWh now spans −1 to 2, and a radar from 0.2 to 0.8 at whole kWh keeps one ring, at 1. Under `max`, a radar's rings keep the steps that fit its radius.

Each axis now shows only the ticks its format prints without rounding: `ScatterChart.XAxis`, `ScatterChart.YAxis` and `RadarChart.RadiusAxis` in React, and `scatter.xAxis`, `scatter.yAxis` and `radar.radiusAxis` in Effect UI. A scatter x axis that prints whole degrees over a Root that prints tenths now shows 1, 2, 3, 4, 5, 6 and 7 instead of 1, 2, 2, 3, 3 and on. A radar with a `max` of 0.5 and whole-number values labeled its rings 0, 0, 0, 0, 0 and 1, and now shows no ring value. A format coarser than the default can leave a narrow axis with one label or none, and so can a radar `max` whose rings fall between the values the format prints.
