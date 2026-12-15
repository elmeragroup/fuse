---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

**Breaking:** every `Heading` level now follows one type scale in every theme, on the 4px
line-height grid: h1 32/40, h2 28/36, h3 24/32, h4 20/28, h5 18/24 and h6 16/24. Neutral themes
set every level at 500 and branded themes at 700. Headings without a `size` prop grow: a neutral h2,
the default level, goes from 18px to 28px, and a branded h1 from 24px to 32px.

Levels 4 to 6 now have theme roles like levels 1 to 3: `--heading-4-size` to `--heading-6-size`,
`--heading-4-leading` to `--heading-6-leading` and `--heading-4-weight` to `--heading-6-weight`. The
size and line height roles are declared once on `:root` and no theme rule restates them. To keep a
smaller heading where the new scale is too large, pass `size` or set the level's roles on your own
scope, such as `--heading-2-size: 1.125rem; --heading-2-leading: 1.5rem;`. A host that keeps its own
tokens and mapped the old branded heading styles should drop its `--heading-<level>-size` and
`--heading-<level>-leading` overrides and keep only the weights. The center value of a Pie, Gauge or
Clock chart now caps at the h4 size, 20px in every theme, where it read h2's 18px neutral and 20px
branded.
