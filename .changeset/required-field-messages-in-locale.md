---
"@elmeragroup/fuse": minor
---

**Breaking:** With a `LocaleProvider` above the field, a `Field.Error` with no children now shows
Fuse's message for a failed native constraint, in the provider's locale, where it showed the
browser's `validationMessage` in the browser's language. Every labeled composite that gets no
`errorMessage` shows it too: `TextField`, `TextareaField`, `NumberField`, `PhoneNumberField`,
`SearchField`, `AutocompleteField`, `SelectField`, `ComboboxField`, `RadioGroup` and
`CheckboxGroup`. A Norwegian form in an English browser now shows "Fyll ut dette feltet." where it
showed "Please fill out this field."

The message names the kind of control: "Choose an option." for an empty select, combobox or radio
group, `multiple` included, "Check this box to continue." for a checkbox, "Turn this on to
continue." for a `Switch`, "Choose a file." for a `FileUpload`, and "Enter an email address." or
"Enter a URL." for a mistyped `type="email"` or `type="url"`. An empty `AutocompleteField` takes
free text, so it gets "Fill out this field." A text that is too short or too long names its
`minlength` or `maxlength`. A value below `min` or above `max` gets "The value is too low." or
"The value is too high.", without the bound, and a time outside a range that runs past midnight
gets "Enter a value in the allowed range."

An error from `Form`'s `errors`, a `validate` result on `Field.Root`, a composite's `errorMessage`
and children on `Field.Error` show as before. Without a `LocaleProvider` above the field, the
browser's message shows, as before.
