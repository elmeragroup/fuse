---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `NavigationMenu` bar whose items fit no longer clips what they draw past their own boxes. A badge
that a trigger or link positions above or below itself, within the bar's width, shows whole again
and takes clicks at its top. Once its list mounts, the bar clips only while it has a sideways scroll
range; before that, as in the server's HTML, it clips. The list carries `data-fits` while its items
fit. A consumer's `overflow-*` class on the list wins whether the bar fits or not.
