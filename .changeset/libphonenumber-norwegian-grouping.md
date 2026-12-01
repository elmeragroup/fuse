---
"@elmeragroup/fuse": patch
---

`PhoneNumberField` groups Norwegian mobile numbers in pairs again under its default metadata, as
Norway's numbering regulation does. With `formatOnType`, typing `41234567` displays `41 23 45 67`.
The field emits `41 23 45 67` with `outputFormat="national"` and `+47 41 23 45 67` with
`outputFormat="international"`. libphonenumber-js 1.13.17, which a fresh install was already
resolving, gave `412 34 567` and `+47 412 34 567`. A field given custom `metadata` formats by that
metadata's rules.

The published range for `libphonenumber-js` moves from `^1.13.16` to `^1.13.17`.
