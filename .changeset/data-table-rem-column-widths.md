---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A sized `DataTable` column now grows with the root font size. The numbers in `size`, `minSize`, `maxSize` and `columnSizing` are px at a 16px root, and the table renders them in rem, so at any other root every sized column and saved width scales with it. At 200% text a column with a `size` of 96 renders 192px wide, and its header no longer cuts to "T…". At a 16px root every column keeps its width. A resize saves widths at a 16px root, so a 50px drag at a 32px root adds 25 to the saved width. The resize handle's step and its `aria-valuenow` and `aria-valuetext` are px at a 16px root too, so at a 32px root an arrow key moves a column 20px and a 96 column announces 96 pixels. An app that saves a width it measured on the page divides it by the root font size over 16 first. Write a length drawn from React's `getSize()` or `getStart()`, or Effect's `ColumnView.size`, in rem, divided by 16, such as `6rem` for 96, so it lines up with the columns.
