---
"@elmeragroup/fuse": patch
---

A virtual `Command` list stays where the user scrolled it when `items` changes to the same rows as fresh objects, as after a background refetch. A query that moves the highlight still scrolls the list to it. Other rows under the same query no longer send the list to the top.
