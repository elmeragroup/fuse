---
"@elmeragroup/fuse-effect": patch
---

The Effect `DataTable`'s rows-per-page `Select` names its hidden dismiss button in the table's `locale`, such as "Lukk" for `nb-NO`, when that differs from the nearest `LocaleProvider`'s. It used the provider's language before.
