---
"@elmeragroup/fuse": patch
---

After a `metadata` change, `PhoneNumberField` keeps a national draft's digits as entered when it
still offers the draft's country and the digits still name the same number. It also keeps an
unfinished draft such as `0`. With `defaultCountryCode="SE"` and `outputFormat="raw"`, a draft of
`0701234567` still submits `0701234567`, and a draft of `0` stays visible and submits `0`. A field
with a controlled `countryCode` keeps them too. When the parent also controls `value`, the field
keeps the draft only while its digits still submit that `value`, and otherwise reads `value` again.
Digits dialed with an exit code, such as `011 1 212 555 0123` from Canada, and digits that start
with the calling code, such as `46701234567` from Sweden, still read as an international number.
