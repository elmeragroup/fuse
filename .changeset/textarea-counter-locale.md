---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`TextareaField` now formats the count and limit in the nearest `LocaleProvider`'s locale and uses
tabular digits to keep the counter steady while typing. It still counts UTF-16 code units, just
like the browser's `maxlength`.
