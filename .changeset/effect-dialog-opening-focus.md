---
"@elmeragroup/fuse-effect": patch
---

`Dialog` scrolls the control it focuses on open into view. In a dialog taller than the viewport,
the first button Tab reaches could take focus below the fold, out of sight. The popup now scrolls
to it, as React Fuse's Dialog does.
