---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`selectColumn` draws no select-all checkbox in a table whose selection holds one row, set by `enableMultiRowSelection: false` or by the Effect `DataTable`'s `rowSelection.multi: false`. Pressing it selected only the page's last row. The header keeps an accessible name, a visually hidden "Selection" in the table's language. Leave `DataTable.SelectAll`, or the Effect `selectAll` part, out of such a table when you write the column yourself.
