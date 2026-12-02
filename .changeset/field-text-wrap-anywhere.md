---
"@elmeragroup/fuse": patch
---

A field's label, title, description, error and legend now break inside a word that does not fit on
a line by itself. A long compound word or an email address in that text no longer holds a field
wider than its parent's room, so a field in a content-sized parent inside a clipping panel stays
within the panel, down to its controls' own minimum width. Controls keep the size they had.

A heading in a horizontal `Field.Root`, or a responsive one past its md width, keeps its longest
word whole when the row shares out its width, so a short label such as `Email` never splits beside
an `Input`. The heading keeps that whole word in its least width, so a word wider than the row
still draws past it, in a fixed 216px row beside an `Input` as in a content-sized parent. A
Checkbox, Switch or Radio label in such a row breaks like the other field text, whether the control
sits beside the `Field.Label` or anywhere inside it.

`CheckboxDescription` sets the labeled checkbox at its own width, or the width its classes give it,
and wraps the note, a string or a node, beside it. The note breaks inside a word, so an email
address in it no longer squeezes the label, and a note of several nodes stays in one column. A long
label wraps at its spaces to leave the note about 5rem. A field with its own width keeps it, and
the note wraps in the room left, so the row stays inside its parent. In a parent that sizes to its
content, the row counts 5rem for a note shorter than that, so the label stays whole. The children
sit side by side in the first column, so a checkbox and a sibling label share a line before the
note. Without a note, or with `false`, `true` or `""` as the note, the row is one column.

A `Slider` with a label and `showValue` wraps the value at the row's end, breaking inside a long
amount, with a gap between the label and the value. The value keeps at least 6rem, or half the row,
so a long label wraps first. A value with no label breaks inside a long amount too.
