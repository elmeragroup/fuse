---
"@elmeragroup/fuse-effect": minor
---

`@elmeragroup/fuse-effect/color-scheme` follows the color scheme after first paint. `layer(options)`
keeps the root's `data-theme` in step with system changes, other tabs' changes and the app's own
choice for as long as the mount it is provided around. It takes the first-paint script's options
plus `disableTransitionOnChange`, `nonce` and the window to follow, and runs the state machine React
Fuse's `ThemeProvider` runs. `onChange(handler)` sends a component the current preference and
resolved scheme, then every later change in the order the runtime published them. `set(value)` is a
command that stores a new preference.
