---
"@elmeragroup/fuse-effect": patch
---

Two `DataTableFilter.view`s over one state, such as a bar for phones and a bar for desktop, open an overlay only in the bar the user pressed. Before, both value popovers opened, and the add menu and the operator list closed at once. Give each view its own `key`. The open state has a new `view` key, so code that compares or builds an `open` value by hand has `view` to add.
