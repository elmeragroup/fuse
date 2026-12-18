---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

An `Accordion` trigger label with a long unbroken word, such as a file name, wraps inside its item, and the caret stays at the end of the row. Prose with an unbroken word in an open panel wraps instead of being cut off. A custom `indicator` is at most half the trigger's width and wraps inside it, and one that cannot wrap, such as a fixed-width image, keeps its width while the label wraps in the room left beside it. In the `infodropdown` variant a wrapped label no longer runs under the caret, and a custom indicator sits at the end of its trigger's row, so a wrapped label stops before it and a wrapped indicator makes its row taller instead of covering the row above. In a right-to-left page the caret and a custom indicator sit at the row's end and the panel's indent at its start.
