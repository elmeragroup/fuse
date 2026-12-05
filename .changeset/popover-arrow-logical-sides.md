---
"@elmeragroup/fuse": patch
---

The `Popover` arrow now points at the trigger when `side` is `inline-start` or `inline-end`. Before,
the arrow had no rule for those sides, so it sat unturned at the popup's start edge. It now sits on
the edge that faces the trigger, as it does for `left` and `right`, and follows `dir="rtl"`.
