---
"@elmeragroup/fuse-effect": patch
---

`Select`, `Combobox` and `Autocomplete` name the visually hidden dismiss button of a modal popup
with the locale's close string, such as "Close" in `en-US` and "Sulje" in `fi-FI`. It read
"Dismiss" in every locale before. A `dismissLabel` in `props` still wins.
