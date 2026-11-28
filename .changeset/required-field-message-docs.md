---
"@elmeragroup/fuse": patch
---

The JSDoc of `isRequired` on `TextField`, `SelectField`, `ComboboxField` and `DateField`, and of
`required` on `Checkbox`, now says which message an empty required field shows, where it comes from
and how to word it. `TextField`, `SelectField`, `ComboboxField` and `Checkbox` show the browser's
constraint message in the browser's language. `DateField` shows its own message in the
`LocaleProvider` locale. `Checkbox` declares `required` itself, so the editor hover and the API
reference carry that rule.
