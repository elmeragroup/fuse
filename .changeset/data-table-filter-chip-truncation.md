---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

An option chip in `DataTableFilter` now keeps its "+N" count of further values whole after its labels. The labels truncate instead, so a chip with 200 values never reads as one with 2. A number or date chip shows its whole summary, both bounds of a range included, and the strip scrolls sideways to reach it. An option, text or boolean value segment still caps at 14rem, its padding and icons included. A long field name truncates, so the operator starts in view in a narrow bar and the strip scrolls to the value and Remove. The field's icon and name cap at half the bar or 12rem, whichever is wider, padding included. The chip's accessible name keeps the whole name. In Fuse for React, a width class on a number or date `DataTableFilter.Value` takes `!`, such as `max-w-40!`.
