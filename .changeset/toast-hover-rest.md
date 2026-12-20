---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A toast stack now holds still under a mouse that rests on the strip of a shorter toast showing above a taller front toast. In Chromium the stack used to expand and collapse on every frame there, and again after a front toast closed under the mouse. While the stack expands or collapses, a toast now changes its height over the same 0.2 s as its move, so a toast behind the front one keeps covering the mouse. A toast whose text grows or shrinks still takes its new height at once, and under reduced motion both still change at once. A stack at rest draws as before.
