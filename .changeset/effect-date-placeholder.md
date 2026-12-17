---
"@elmeragroup/fuse-effect": patch
---

An empty `DateField` or `DatePicker` input, or an empty `DateRangePicker` end, now shows the
locale's date format as its placeholder, in the muted italic letters React Fuse shows, such as
`mm/dd/yyyy` in en-US and `pp.kk.vvvv` in fi-FI. A placeholder set on the input replaces it, and
shows in muted italic too, as one on DateField's time input now does. While a placeholder shows, a
range end is 0.3ch wider, which fits the hint in the system sans-serif, Times New Roman, Arial and
Verdana.
