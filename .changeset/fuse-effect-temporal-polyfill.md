---
"@elmeragroup/fuse-effect": minor
---

Import `@elmeragroup/fuse-effect/temporal-polyfill` in the server and browser entries before any
module reads `Temporal`. It installs the fallback only where the host lacks Temporal.
