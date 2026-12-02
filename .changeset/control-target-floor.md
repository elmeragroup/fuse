---
"@elmeragroup/fuse": patch
---

`Checkbox`, `Radio` and `Switch` keep a hit target of at least 24px by 24px at their built-in sizes
under any root font size or a Tailwind host's `--spacing`. Their targets grew from spacing-step
insets alone, so at the default 0.25rem spacing step a host root under 13px left a Checkbox or
Radio target under 24px tall: 22px at a 12px root and 18px at 10px. A dimension that already
measured at least 24px keeps its previous size, and under a Tailwind host it still follows the
host's spacing step.
