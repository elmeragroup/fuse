---
"@elmeragroup/fuse": patch
---

`Sidebar.Provider` no longer throws away page content that is still loading when React hydrates a server-rendered page on a phone. Until now, a section inside a Suspense boundary went back to its fallback, and text the user had typed in it was lost.
