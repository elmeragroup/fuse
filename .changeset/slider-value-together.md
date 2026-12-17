---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The `Slider` value text, which React draws with `showValue` and Effect in its `value` part, no
longer breaks inside a number. Each formatted value is a `<span>` of its own inside the `<output>`,
and each span but the last ends with the en dash, so a range wraps only between its values.

A value too wide to sit beside the label moves onto its own line, and a slider still shrinks inside
a narrow flex row or grid track. A query by the value's whole text, such as Testing Library's
`getByText("20 – 80")`, no longer finds the `<output>`; read the `<output>`'s `textContent` instead.
