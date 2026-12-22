---
"@elmeragroup/fuse": patch
---

A form reset now reaches fields that React's `Activity` or a Suspense fallback hides. Until now, a reset of a hidden wizard step left the old text in `SearchField`, `NumberField`, `PhoneNumberField`, `Slider` and the date inputs, and the form submitted it. `Checkbox` and `Switch` could stay checked on screen but be missing from the submission.
