---
"@elmeragroup/fuse": patch
---

`AlertDialog.Content` cancels the default action of a held Enter's auto-repeats. When a form's
submit opens an alert dialog, the Enter that submitted it is often still down. Its repeats used to
activate the focused button. With focus on Cancel, a repeat closed the dialog. When focus returned
to a control that submits the form on Enter, later repeats submitted the form again and reopened
the dialog for as long as the key was held. With focus on the action button, the first repeat
confirmed the action. A fresh Enter press can still activate a focused, enabled button.
