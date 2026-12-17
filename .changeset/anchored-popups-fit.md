---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A long URL or email address now wraps inside a `Popover`, a `PopoverInfoButton` and a `Tooltip`.
A `Popover` at its default width narrows to fit a phone at 200% text. In React, a `Popover`,
`Tooltip` or date picker popup without a set width no longer ends past the viewport's right edge
when its content fits the viewport. In React, content wider than the room that cannot narrow, such
as a table, now runs past an auto-width `Popover` or a `PopoverInfoButton` instead of widening it,
as in Effect UI. Hold it in an element with `overflow-x-auto`. A `Tooltip` whose text mixes
inline elements, such as a `<kbd>` or `<strong>`, can now split a short word, so hold such text in
one `<span>`.
