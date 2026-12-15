---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Link`'s default underline, `underline="always"`, is now the text's own color at rest, where it
was a dimmed line. On hover the line doubles in thickness and no text moves. A link in a sentence
often has the sentence's color, and the dimmed line was too faint to mark it as a link.
`underline="hover"` and `underline="none"` are unchanged.
