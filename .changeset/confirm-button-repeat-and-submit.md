---
"@elmeragroup/fuse": patch
---

`ConfirmButton` no longer confirms when Enter is held. Before, the key's auto-repeat clicked the
armed button and called `onConfirm`.

A `ConfirmButton` with `type="submit"` now submits its form only on the confirming press. Before,
the press that armed it also submitted the form, and so did every press while
`isVisuallyDisabled` was on.
