---
"@elmeragroup/fuse": patch
---

`Checkbox`, `CheckboxItem`, `CheckboxCard`, `Switch` and the radios of a `RadioGroup` with a `name` keep a choice made by clicking their label in a server-rendered page before React hydrates it, and report it to their change handler once. They used to go back to the state the server rendered.
