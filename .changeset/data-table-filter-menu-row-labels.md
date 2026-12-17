---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The rows of the `DataTableFilter` add menu, its value submenus and the value popover's option list now show a long label whole. A field row, a value row and a quick-search row wrap their label onto more lines instead of cutting it short, so values that differ only at their end, such as "kostnadssted 4010" and "kostnadssted 4020", can be told apart. A quick-search row keeps the field's name and "›" before the value. The menu keeps its width. A row's check, icon, count, dot, caret and switch stay whole on the label's first line. A row on one line looks as it did before when each of these parts is no taller than a line of text, as the documented 16px icons are. A taller part, such as a 24px icon, centers on the label's first line too, so it now sits nearer the row's top than its middle.
