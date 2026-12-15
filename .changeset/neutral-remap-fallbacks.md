---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

In a Tailwind build that imports `fuse/css` or `fuse-effect/css`, `bg-neutral-200` now uses
Tailwind's default color when `--neutral-200` is missing. The same holds for every neutral step.
Before, `bg-neutral-200` painted a transparent background. A value from `themes.css` or your own
CSS still takes precedence.

One case changes for a host that worked around the missing color. Without `themes.css`, a
`var(--color-neutral-200, #dbeafe)` in CSS that the same Tailwind build compiles used to paint the
host's fallback and now paints Tailwind's neutral 200. To keep that color, set
`--neutral-200: #dbeafe` on `:root`.
