---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A horizontal `Toolbar` and an `ActionBar` wrap their items onto more rows, inside the bar's border,
when the items do not fit on one row. A horizontal bar is as wide as its items and no wider than its
container, and an `ActionBar` grows upward. A vertical `Toolbar` keeps its items in one column.

A toolbar input grows into the row's free space from a floor of 11 digits of its text, and it moves
to the next row before it narrows below the floor. The floor sets the input's size along the row, so
a `w-*` class on the input no longer sizes it in a horizontal bar. Set `--toolbar-input-floor` on the
input to change the floor, and `max-w-*` to cap it, such as `max-w-16 [--toolbar-input-floor:4rem]`
for a zoom field. A labeled field placed in the bar, such as a `NumberField` or a `SelectField`,
starts from the width of its content and grows into the row's free space, and it moves to the next
row when it does not fit beside the other items. Its content width replaces a `w-*` class on the
field, so in a bar with free room the field grows past it, and `max-w-*` caps it.

A bar in a flex row beside an item that can shrink, such as a truncated title, now shrinks beside it
and wraps its items. Give the bar `shrink-0` to keep it on one row. A bar placed with
`absolute left-1/2 -translate-x-1/2` has only half its container to fit into, so give it `w-max` to
keep one row while it fits. A plain `max-w-*` on the bar replaces its cap. To keep a bar on one row
and let an `overflow-x-auto` wrapper scroll it, give it `w-max max-w-none`.
