---
"@elmeragroup/fuse": patch
---

Text typed into a server-rendered page before React hydrates it now stays. `TextField`, `TextareaField`, `NumberField`, `Input`, `Autocomplete`, `Combobox`, `Command` and `InputGroup.Input` lost it during hydration, or kept it on screen without calling their change handler. Each now calls the handler once with the whole text.
