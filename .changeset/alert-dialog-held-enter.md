---
"@elmeragroup/fuse": patch
---

`AlertDialog.Content` cancels the default action of a held Enter's auto-repeats. When a form's
submit opens an alert dialog, the Enter that submitted it is often still down. Its repeats used to
activate the focused button: on Cancel, the dialog closed and the form submitted again for as long
as the key was held; on the action button, the first repeat confirmed the action. A fresh Enter
press can still activate a focused, enabled button.
