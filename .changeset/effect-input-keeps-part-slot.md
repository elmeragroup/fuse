---
"@elmeragroup/fuse-effect": patch
---

An Effect `Input` drawn on a part that has its own `data-slot`, such as `toolbar.input`, keeps that slot instead of replacing it with `input`, as React Fuse's `Input` does in a `render` prop. A bare `Input` still writes `data-slot="input"`.
