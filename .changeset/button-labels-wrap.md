---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Long `Button` labels now wrap within the available width, even when a single word is too wide.
Buttons grow to fit extra lines without stretching to match taller neighbors. In a row with the
`flex` or `inline-flex` class, a button beside other content keeps its one-line width, up to the
row's width, unless the row has `flex-wrap` or the button sets its own width. If a button sits alone
in a wrapper, or the wrapper turns into a row only at a breakpoint, add `shrink-0` to the wrapper,
with the same breakpoint, such as `sm:shrink-0`, to keep it as wide as its buttons.
