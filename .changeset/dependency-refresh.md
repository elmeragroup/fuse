---
"@elmeragroup/fuse": patch
---

Refresh runtime dependencies to the latest admitted versions. React and
React DOM are 19.3.0. Base UI is 1.8.0; its exact published pin moves with
the catalog. `libphonenumber-js` is 1.13.13.

`Code` and the docs renderer highlight through sugar-high's granular `core`
and `lang/javascript` entries instead of the root barrel, so the `code`
entry carries only the JavaScript preset instead of every language preset.
