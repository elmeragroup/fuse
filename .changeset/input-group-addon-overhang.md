---
"@elmeragroup/fuse": patch
---

An `InputGroup` addon beside a button or a kbd stays inside the group's border. It used to reach
up to 3px past it through a negative margin, so a full-width `InputGroup`, `ComboboxField` or
`SearchField` with a button at its end made the page scroll sideways. The addon now takes the same
room off its own padding, and its button and kbd sit where they did.
