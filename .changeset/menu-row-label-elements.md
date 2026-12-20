---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A label the consumer wraps in an element inside an `Autocomplete`, `Combobox` or `Command` row,
such as a `<span>` around an email address, now wraps inside the row instead of running past it.
The rule reaches every direct child element without a `data-slot`, so a trailing id, count or price
in its own element also wraps when the row is narrow. Give a part that must stay whole `shrink-0`.
`PhoneNumberField` keeps each country's dial code on one line.
