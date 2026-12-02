---
"@elmeragroup/fuse": patch
---

A `PhoneNumberField` without `countryCode` now reads its `value` again in a render that shows a
paste or a picked country, changes `outputFormat`, and replaces `metadata` or drops the shown
country from `countries`, when the number the field carries over does not submit that `value`.
Before, its rule for a format change could keep the number as it carried it.

In a field with `countries={["SJ"]}`, `outputFormat="national"`, `autoDetectCountry={false}` and
`value=""`, a paste of `+358401234567` proposes `040 1234567`. Answered with `value="040 1234567"`,
`countries={["FI"]}` and `outputFormat="e164"` in one render, the field showed `401234567` and now
shows `0401234567`. It still submits `+358401234567`.

In a field with `countries={["SE", "SJ"]}`, `preserveOnCountryChange` and
`value="+44 (0)0 20 7946 0958"`, pick Svalbard and echo its output, `+4402079460958`, then pick
Sweden and keep `value` at `+4402079460958`. That pick proposes the same value, so `onChange` does
not fire. A later render with `outputFormat="international"` and
`metadata` from `libphonenumber-js/metadata.max.json` submitted `+44 02079460958` and now submits
`+44 20 7946 0958`.
