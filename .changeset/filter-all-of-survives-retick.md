---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A `DataTableFilter` multi-option filter keeps "includes all of" and "excludes all of" when a user unticks a value and ticks it again in the same open list. The filter used to come back as "includes any of" or "excludes any of". This also holds for Select all. A filter with one value still reads "includes" or "excludes", and once the list closes, the next value makes it "any of" as before.
