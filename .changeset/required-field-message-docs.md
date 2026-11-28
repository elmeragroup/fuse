---
"@elmeragroup/fuse": patch
---

The JSDoc of `isRequired` on `TextField`, `SelectField`, `ComboboxField` and `DateField`, and of
`required` on `Checkbox`, now says which message an empty required field shows, where it comes from
and how to word it. `TextField`, `SelectField`, `ComboboxField` and `Checkbox` show the browser's
constraint message in the browser's language. `DateField` shows its own message in the
`LocaleProvider` locale. To word only the empty message, each names the field built from parts
with a `validate` on `Field.Root` and the empty value that `validate` gets. `Checkbox` declares
`required` itself and says that inside `Form` it needs a `Field.Root` to block the submit and a
`Field.Error` to show the message. `DataTable.SelectAll` and `DataTable.SelectRow` declare its
`false` default.
