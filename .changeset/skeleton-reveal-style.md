---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`SkeletonReveal` keeps an inline `overflow` or `flex` style that the app changes while the reveal animates its height. It used to put the old value back when the animation ended.
