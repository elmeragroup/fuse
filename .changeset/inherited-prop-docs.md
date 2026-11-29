---
"@elmeragroup/fuse": patch
---

32 props that Fuse parts take from Base UI now have JSDoc, so the API reference and an editor hover
describe them. They include `children` on the `Select`, `Combobox` and `Autocomplete` parts,
`defaultValue` on `Field.Control` and `Toolbar.Input`, `disabled` on `ActionBar.Root` and the `id`
of each `DropdownMenu` item. Before, the reference had no row for them. Their types are unchanged.
