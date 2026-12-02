---
"@elmeragroup/fuse": patch
---

`PhoneNumberField` now submits a picked country's number with its `+` when the parent echoes that
number with its own `+` only after changing `outputFormat` twice, ending at `outputFormat="raw"`.
The echo arrives in the render that replaces `metadata`.

With `countryCode="NZ"`, `countries={["AU", "NZ"]}`, `preserveOnCountryChange` and
`autoDetectCountry={false}`, a pick into Australia that proposed `+61401234567` used to submit
`401234567` or `0401 234 567` there. It now submits `+61401234567`, as it does when the echo comes
first.

`PhoneNumberField` also takes the E.164 echo of a picked number entered with a trunk zero after its
calling code. A pick into Sweden from `+46 (0)701234567`, echoed as `+46701234567` after a format
change, used to submit `+46 (0)701234567` there. It now submits `+46701234567`.
