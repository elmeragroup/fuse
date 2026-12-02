---
"@elmeragroup/fuse": patch
---

A `CheckboxGroup` with a `label` now names its options group by the legend. That group carries
the validation error as its accessible description, and before this it had no name. The fieldset
and the options group now share the legend's name, so `getByRole("group", { name })` matches both.
