---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

**Breaking:** the default type of each `Heading` follows document density. At a 16px root,
dense h1 to h6 use 24/32, 20/28, 18/24, 16/24, 14/20 and 14/20 at weight 500 in every theme.
Comfortable headings use 32/40, 28/36, 24/32, 20/28, 18/24 and 16/24 at weight 500 in neutral
themes and 700 in branded themes. A document without `data-density` gets dense headings.

Levels 4 to 6 now have the same theme roles as levels 1 to 3. Hosts that customize
`--heading-<level>-size`, `--heading-<level>-leading` or `--heading-<level>-weight` can keep those
overrides for comfortable headings. Set the corresponding `--dense-heading-<level>-*` properties
for dense headings. For example, use `--dense-heading-2-size: 1.125rem` and
`--dense-heading-2-leading: 1.5rem` to keep a dense h2 at 18/24. To change a single heading, pass
`size` or `font` without changing its level.

The center value of a Pie, Gauge or Clock chart now caps at the comfortable h4 size, 20px in every
theme, where it read h2's 18px neutral and 20px branded.
