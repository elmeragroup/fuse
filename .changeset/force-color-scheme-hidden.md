---
"@elmeragroup/fuse": patch
---

`ForceColorScheme` now ends its force while React's `Activity` hides it, and starts it again when the boundary shows. Before, the scheme of a page that a router keeps hidden, such as Next.js with `cacheComponents`, stayed on the next page.
