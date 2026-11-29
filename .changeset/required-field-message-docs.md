---
"@elmeragroup/fuse": patch
---

The JSDoc of `isRequired` on `TextField`, `SelectField`, `ComboboxField` and `DateField`, and of
`required` on `Checkbox`, now says which message an empty required field shows, where it comes from
and in which language. `TextField`, `SelectField`, `ComboboxField` and `Checkbox` show the browser's
message in the browser's language. The three composites take no `validate`, so the message cannot
be reworded on them, and each names the Field page's Required message example, which builds the
field from parts. A required `Checkbox` inside a `Form` with its default settings blocks the submit only inside a `Field.Root`,
and shows a message only with a `Field.Error`. `DateField` shows its own message in the
`LocaleProvider` locale, and its `errorMessage` replaces every message the field shows, the
incomplete and out-of-range ones included. `Checkbox` declares `required` itself.
