---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `Link` with an icon and its own `dir`, such as an English link in Arabic text, no longer draws
its icon over the text beside it. In text that mixes directions, give the link its label's own
direction with `dir` on the link itself, such as `dir="ltr"` for an English label in Arabic text or
`dir="rtl"` for an Arabic label in an English paragraph, and keep the paragraph's own `dir`.
`dir="auto"` takes the direction from the label. A `dir` on an element between the link and its
paragraph, such as a `span`, does not help.

A link with an icon and its own `dir` is an `inline-block`. It moves to the next line as one box
when it does not fit, and its text wraps inside it, so punctuation right after it can wrap onto a
line of its own. The box resets the paragraph's `text-indent` and stays within the paragraph's
width. A display class on the link, such as `inline`, wins over the `inline-block` and brings the
overlap back.
