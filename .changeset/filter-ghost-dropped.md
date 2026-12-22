---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`DataTableFilter` closes a filter's value popover when the app removes that filter, also after the user cleared the filter in the popover and the app restored it. The popover stayed open on an empty chip. In React it also stayed open whenever the app removed a filter whose popover was open. Focus in the popover now moves to the neighboring chip, or to the Trigger when no chip is left. In Effect it was lost.
