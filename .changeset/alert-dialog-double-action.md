---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`AlertDialog` no longer runs its action a second time while it closes. A double click on the action, or Enter pressed twice, could call `onAction` twice, so a payment or a delete could be sent twice. In `fuse-effect`, only a second Enter could.
