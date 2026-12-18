---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`LiveLineChart` keeps a plot of 96 px, or half of a narrower chart, when large text or a long value leaves too little room for the badge beside it. The badge then covers the plot from its right end, up to the plot's full width. It wraps at a space in the value but never inside its number, and it paints over the line, the area and the live dot in any part order. When the window stands still, as it does while the chart is paused or under reduced motion, a time axis with no room for a label at its interval shows one label at a finer interval if one fits.
