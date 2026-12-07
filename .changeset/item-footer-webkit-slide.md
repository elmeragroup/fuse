---
"@elmeragroup/fuse": patch
---

An `Item.Footer` that renders with `mode="visible"` now slides in from above in WebKit, as it does
in Chromium. Before, it only faded in there. WebKit leaves a registered `--tw-*` property without
its initial value inside `@starting-style`, so the footer's starting `translate`, which read the
unset x axis, was invalid there. The starting style now sets both axes.
