---
"@elmeragroup/fuse": patch
---

`Tabs.Root` now calls `onValueChange` once for a click on a tab that the app opens late or refuses. Before, the press reported the tab as it took focus, and the click reported it again. A later click on the same tab still reports it.
