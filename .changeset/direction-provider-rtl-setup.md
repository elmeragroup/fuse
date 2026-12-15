---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": patch
---

`@elmeragroup/fuse/theme` and the root entry now export `DirectionProvider` and `DirectionProviderProps`. A right-to-left app sets `dir="rtl"` on `<html>` and wraps itself in `<DirectionProvider direction="rtl">`. Before, Fuse exported no provider, and a copy of Base UI that the app installs can be a second instance, whose context Fuse's parts do not read. With `dir` alone, a Popover on `inline-end` opened on the right of its trigger. Left-to-right apps need no change.

Both package READMEs have a new "Right-to-left" section. `@elmeragroup/fuse-effect` has no code change. Its components read the CSS `direction` in the browser, so a right-to-left app that renders only in the browser sets only `dir="rtl"`. A server-rendered one also wraps its view in the kit's `DirectionProvider` at `"rtl"`, so the server HTML already has a horizontal Slider's thumb on the right-to-left side.
