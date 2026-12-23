---
"@elmeragroup/fuse": patch
---

`Textarea` and `InputGroup.Textarea` without an initial value, and `Toolbar.Input` without `render`, report text typed into a server-rendered page before React hydrates it to `onChange` once. A controlled one used to lose that text, and the others kept it without calling `onChange`. A `Textarea` or `InputGroup.Textarea` with an initial value still goes back to it, unless a `Field.Control` renders it. `Textarea` is now a client component. A server component can still render it.
