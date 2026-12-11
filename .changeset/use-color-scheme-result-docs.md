---
"@elmeragroup/fuse": patch
---

`UseColorSchemeResult`, what `useColorScheme` returns, now documents its fields in editor hovers:
`colorScheme` is the stored preference or the configured default, `resolvedColorScheme` is the
scheme the root shows and stays `undefined` until the platform is read, and `setColorScheme` stores
a new preference. Its fields and the hook's behavior are unchanged.
