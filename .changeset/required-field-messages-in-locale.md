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

To word the message for a required field left empty, pass the new `requiredMessage` prop to
`Field.Root` or to `TextField`, `TextareaField`, `NumberField`, `PhoneNumberField`, `SearchField`,
`AutocompleteField`, `SelectField`, `ComboboxField`, `RadioGroup`, `CheckboxGroup`, `DateField`,
`DatePickerField`, `DateRangePickerField` or `DateRangePicker.Root`. The field shows it when
validation reports a missing required value, and on `Field.Root` also without a `LocaleProvider`.
Other constraints keep their usual messages, the browser's without a `LocaleProvider`. An error
from `Form`'s `errors`, a `validate` result and `errorMessage` show in its place. A `Field.Error`
that names a validity state with `match` shows the `requiredMessage` over a `Form` error under the
field's name. A `CheckboxGroup` shows it only for a `required` member. On submit it needs a `name`
too, while on change or blur a member's own validation can show it without one. A field built from
parts no longer needs a `validate` to word that message.

An empty required `DateField`, `DatePickerField` or `DateRangePickerField`, and a `DateInput.Root`
inside a `Field.Root`, now shows the message of any other required field. In `en-US` that is "Fill
out this field.", where it showed "Please fill out this field."; the other locales keep their
words. The `dateField.valueMissing` string is gone. An incomplete, out-of-range or unavailable date
keeps its own message, and `requiredMessage` does not replace it. In a native `<form>` without
Fuse's `Form`, an empty required date now blocks the submit with the browser's own message, where
it showed DateField's.
