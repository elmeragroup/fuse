---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Pressing or tapping a tab or a NavigationMenu bar link near the edge of a list that scrolls now opens it. The list used to scroll the pressed item into view as the press focused it, before the pointer came up, so the release landed elsewhere and the click missed. The list now scrolls the item into view after the click. Keyboard focus still scrolls it at once.
