---
"@elmeragroup/fuse": minor
---

**Breaking:** `Sidebar.Trigger` no longer takes `size` or `children`. The trigger is a fixed
`icon-sm` square that draws its own icon, and it never rendered either prop, so
`<Sidebar.Trigger size="lg" />` and `<Sidebar.Trigger>Menu</Sidebar.Trigger>` type-checked and
changed nothing. Both now fail type-checking. Remove the prop. `variant`, `className`, `render`
and the rest of Button's props work as before.
