---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Link's marked icon now scrolls with its text right to left too, in a scroll area such as a Sheet body or Sidebar content. It used to stay where it first drew while the text scrolled away. A left-to-right link whose parent is right to left keeps its earlier placement, so give its scroll container `relative`.
