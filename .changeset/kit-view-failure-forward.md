---
"@elmeragroup/fuse-effect": patch
---

A throw in the `view` of `Field`, `Select`, `SelectField`, `Combobox`, `ComboboxField`,
`Autocomplete`, `AutocompleteField`, `DropdownMenu`, `Tooltip`, `NavigationMenu`,
`NavigationMenuInline`, `AlertDialog`, `Calendar`, `RangeCalendar`, `DatePicker`, `CheckboxGroup`,
`CheckboxItemGroup`, `RadioGroup`, `RadioItemGroup`, `Popover`, `PopoverInfoButton` or an
`Accordion` item now shows the `fallback` passed to that call and sends its `onFailure` once.
Before, the component drew nothing in its place and `onFailure` never ran.
