---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Changing `controlPosition` on a `CheckboxItem`, `RadioItem` or `SelectionItem.Shell` now moves the control and the SubSections. Before, it mounted new ones, which lost the text typed in a SubSection's field and, in React, an uncontrolled check.
