---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Button` with `variant="link"` underlines its label's text at rest in the text's color, and thickens
the line to `max(2px,0.125em)` on hover, as `Link`'s default underline does. Before, it underlined
only on hover, and in a theme whose `primary` is the text color nothing but its place marked it as a
link. A component that takes Button's variants draws the same line under its label's text, and none
under an icon. The variant keeps button height and padding.
