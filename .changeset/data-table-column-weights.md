---
"@elmeragroup/fuse": minor
---

`DataTable.Content` and the registered `table.Content` take `columnWeights`, the weight of each
column by id, such as `{ subject: 12, channel: 3 }` for CSS `12fr` and `3fr`. With
`columnSizingFeature`, a visible weighted column without a `columnSizing` entry takes its share of
the width the px columns leave, so the table fills its container within its width bounds. The
server markup already carries the shares, so the table does not change width on hydration. The
table stops shrinking at the width where a weighted column would go below its lower bound, and a
narrower container scrolls sideways. A resizable weighted column uses the greater of `minSize` and
32px. The table stops growing when a weighted column reaches its `maxSize`. When one column's
minimum needs more width than another column's maximum allows, the minimum wins, and the other
column renders wider than its `maxSize` until the first resize.

The first resize that changes a width saves px widths for all visible columns to `columnSizing` in
one update, each within its bounds, so the app keeps saving px. A click or a canceled drag writes
nothing. Enter or a double-click on the column's `DataTable.ResizeHandle` drops its entry, and a
weighted column takes its share again. The handle announces a weighted column's rendered width.
While a drag on a weighted table is in progress, the table's other handles, in every view of the
table, neither resize nor reset a column. The release writes nothing when the table instance or
any visible column's saved width differs from its value at the press.

Use `DataTable.Root` to compose a weighted table from parts. It is a `Table.Root` that takes
`table` and `columnWeights` and sizes the table for its columns. Compose `DataTable.Header` and
`DataTable.Body` inside it in place of a `Table.Root` with `className="w-0 table-fixed"`, which
still works for a table without weights.

A table without weights changes too. `DataTable.Content` on a table with `columnSizingFeature` lays
the table out again when its `columnSizing` or visible columns change, also when the app's
`useTable` selector leaves them out. Before, a resize committed to `columnSizing`, or a hidden
column, showed only once something else rendered the table. The registered `table.Content` already
did this. The leaf header cells of a table with
`columnSizingFeature` carry `data-column-id`.
