---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A tour with one step no longer shows "1 of 1" and a lone dot: `Tour.Progress` and Effect's
`progress` part draw nothing in any run of one step, as their documentation says, not only in a
run started with `mode: "step"`. The header keeps the close button at its end when no progress
precedes it, so a one-step tour and a step-mode run show it in the same corner as a longer tour.
