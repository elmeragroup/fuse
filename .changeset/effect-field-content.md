---
"@elmeragroup/fuse-effect": minor
---

`FieldContent` is React Fuse's `Field.Content` for Effect UI: the column that holds a label and its
description or error beside a checkbox, switch or radio. Draw it on the consumer's builder, such as
`FieldContent(h.div)`, as a direct child of a horizontal `Field` root. The control then sits on the
label's first line and the description sits 4px below the label, as in React Fuse. A plain `div` in
its place left the control centered beside the whole column and the description against the label.
