---
"@elmeragroup/fuse-effect": minor
---

**Breaking:** Upgrade `effect` to `~4.2.1`. Fuse now reads shared state through Effect UI's `provider` field. This restores Loader's default and translated labels and fixes shared state in overlays, date range pickers and other components.

Required checkboxes, switches and radio groups now block native form submission when empty. To validate in `update`, use Fuse's `Form` or set `novalidate` on the form. To require at least one checkbox, validate the group's value and set `invalid` when empty. Marking every member `required` requires every enabled member to be checked.

If you match the kit's `ToastProvider` messages directly, replace `TouchedOutside` with `PressedOutside`.
