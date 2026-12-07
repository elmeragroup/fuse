---
"@elmeragroup/fuse": patch
---

`Sidebar` now leaves ⌘B, or Ctrl+B outside Apple platforms, to a text field inside an open shadow
root, such as a rich text editor's. Before, the page Sidebar saw the shadow host instead of the
field, toggled and canceled the press.
