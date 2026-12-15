---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A color scheme that `setColorScheme` sets now stays for the life of its `ThemeProvider` when the browser refuses to store it, such as with blocked or full local storage. Before, a call from a child's effect ran ahead of the provider's own mount effect, and the provider then put the default scheme back. The provider lost the preference the same way when React ran its effects again, as StrictMode does in development. A provider that unmounts and mounts again still starts from storage, so it does not keep a preference that storage refused. Fuse Effect's `layer` runs the same color-scheme runtime, and a `set` there cannot run before the layer connects.
