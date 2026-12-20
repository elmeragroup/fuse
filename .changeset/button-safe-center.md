---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A one-line `Button` label wider than the Button's content box now starts at the start padding and
overflows at the end, in either direction, instead of running past both edges. A label that fits
the content box stays centered. A label wider than the content box but narrower than the Button,
which used to stay centered inside it, now keeps its start at the start padding and runs past the
end edge, so give such a Button a width that fits its label. Browsers without safe alignment, below
Chrome 115 and Safari 17.6, center the label as before.
