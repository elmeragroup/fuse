---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A tab list drawn with `tabsListVariants()` and no `data-orientation`, outside a Tabs root or in a horizontal one, now draws as a horizontal list: it keeps the control height, or 2px more for a `line` list, which also takes its bottom padding and margin and sets its tabs on its bottom edge. It was as short as its tabs. In a vertical root it still draws as a vertical list.
