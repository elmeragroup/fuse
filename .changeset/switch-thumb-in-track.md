---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Switch` track now grows with the root font size, and with a Tailwind-source host's `--spacing`,
as its thumb does, so at a 200% root font size the thumb stays inside the track. At a 16px root
font size the switch keeps its 32px by 18.4px track, or 24px by 14px at `sm`.
