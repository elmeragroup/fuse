---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`ListDetail` keeps its pane, and a draft typed in it, while an ancestor hides it with CSS, such as a closed tab that stays mounted. It used to change to the Sheet layout, which remounted the detail, and with focus in the pane it also opened the Sheet over the page. A `ListDetail` that shows again in a narrower space changes layout then.
