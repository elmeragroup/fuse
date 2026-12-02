---
"@elmeragroup/fuse": minor
---

A `DataTable` with `columnWeights` now holds each weighted column's `minSize` and `maxSize` on that
column instead of widening the whole table. The table holds a column that its share would take past
a bound at that bound, and divides the width left among the other weighted columns by weight. It
fills its container whenever every column fits at its minimum, up to its px columns and the weighted
maximums together. Before, a table with px columns of 96 and 120, a `12fr` column with a `minSize` of
160 and a `3fr` column with a `minSize` of 80 needed 616px and scrolled sideways in a 600px
container, though its columns fit in 456px. Before, the first weighted column to reach its `maxSize`
also stopped the table from filling its container. Now the table stops growing only when every
weighted column has a `maxSize`. A weighted column whose `maxSize` is below its lower bound now
renders at its `maxSize`, as TanStack reads its width, instead of at the lower bound until the
first resize. `DataTable.ResizeHandle` renders nothing for a resizable column with one possible
width, where before its handle was clipped below the 24px target size. A weighted column has one
width when its `maxSize` is at most the greater of its `minSize` and 32px, such as a `maxSize` of 24.
A column with a px width has one width when its `maxSize` is at most its `minSize`, and gets no handle
when its `maxSize` is below 26px, the narrowest header cell that holds the handle's target.

**Breaking:** a parent that sizes to its content, such as an auto-width `inline-block`, a grid
`auto` track or a float, now takes the weighted table's minimum width, its px columns and the
weighted columns' minimums together, as its preferred width. Before, the table's percentage widths
made such a parent as wide as the space around it. The table still fills the parent, up to its px
columns and the weighted maximums together. Give the parent a width to have the table fill more. An
unnamed inline-size `@container` query in a cell, with no nearer inline-size container, now
measures the weighted table's scrolling box, except during a resize drag, so give a cell that
follows the host's breakpoints a named container query. At the
browser floor, Chrome 111 and Safari 16.4, an `inline-block` parent may align to the table's bottom
edge instead of its first row. Apart from the handle above, a table without `columnWeights` is
unchanged.
