---
"@elmeragroup/fuse": patch
---

`SkeletonReveal` calls a data render function when the parent renders the reveal, when the skeleton and the content swap, and when a context it reads with `use` changes. It no longer calls it again when only the reveal renders itself, such as at the end of a fade. A pane on its way out keeps what it last drew.
