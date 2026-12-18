---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

An area's `gradient` look now fades from each end of the value axis to clear at the zero line. `gradient-reverse` is strongest on the zero line and clear at each end. A negative `gradient` area used to be strongest at 0 and clear at the axis minimum. It is now strongest at the axis minimum and clear at 0. In a chart whose value axis also goes below 0, a positive `gradient` area now clears at 0 instead of at the plot's bottom. In a chart whose value axis does not go below 0, an area looks as before.
