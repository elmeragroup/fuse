---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A chart lets go of its pinned tooltip when its data empties, such as while the next period loads. In React, the pin used to stay with no tooltip to show it, so no hover opened one after the data came back. The polar charts of `fuse-effect` used to open the old tooltip again over the new data. A pie whose values are all 0 kept its tooltip open over the empty chart, in both packages, and still showed it once the values came back. Values that are all null now also let go of the tooltip in radial, radar and clock charts. A default item still comes back with its data in the polar charts.
