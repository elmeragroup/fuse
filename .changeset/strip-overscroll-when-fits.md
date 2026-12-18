---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Tabs list that fits its room now passes a sideways wheel or swipe to the box that scrolls around it, as a NavigationMenu bar that fits does. Chromium used to hold the scroll in the list, so a wide page or table under the pointer did not move. A list that overflows, or one drawn from the recipe without its watch, still keeps a swipe past its end. The watch marks a Tabs list that fits `data-fits`, as it marks a NavigationMenu bar's list, and marks a bar's list that overflows `data-has-overflow-x`, as it marks a Tabs list.
