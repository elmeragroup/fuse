---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A held Enter in `Command` now runs only the row its first press chose. When that press opened a page or the dialog, the key's repeats ran the first row there, once per repeat, so a command the user never chose could run. In `fuse-effect`, a consumer's `keydown` handler no longer gets the repeats of an Enter held in `Command`'s input.
