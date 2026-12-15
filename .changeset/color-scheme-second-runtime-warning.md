---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

One color-scheme runtime per document is the supported setup: one top-level `ThemeProvider` in
React, or one `FuseColorScheme.layer` in Effect UI. Several roots or layers on one document do not share a color
scheme. Each keeps its own preference, so `setColorScheme` or `set` in one does not reach the
readers of another, and the other's next write puts its own `data-theme` back.

In development, Fuse now warns once per document when two runtimes from the same copy of Fuse are
connected at the same time. Render a widget under the app's `ThemeProvider` instead of giving it a
root with its own provider, and use a portal from that subtree if the widget belongs elsewhere in
the DOM. A React root beside an Effect UI layer, or two separately built copies of Fuse, do not see
each other and do not warn. Production builds and server renders behave as before.
