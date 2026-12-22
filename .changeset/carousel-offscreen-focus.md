---
"@elmeragroup/fuse": patch
---

Tab no longer reaches a `Carousel` slide that has scrolled out of view after the button that had focus in it was removed, such as an Add button that becomes "Added". Before, the next Tab could land in that slide and scroll the carousel back to it.
