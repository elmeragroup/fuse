---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Tour popup whose step element leaves it no room on any side, such as an element that fills a phone screen at 200% text, now shifts onto the element and stays on screen, so Close, the title and Next stay reachable. A side has room when it fits the whole popup, or a scrolling popup tall enough to show Close whole; a step with room on a side keeps its placement. A popup given its own `collisionAvoidance` keeps it.
