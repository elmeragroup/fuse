---
"@elmeragroup/fuse": patch
---

`Code` now highlights with `sugar-high` 2.7.0, and Fuse publishes exactly 2.7.0 instead of
`^2.4.0`. A sugar-high patch release can change the colors `Code` renders, so an app gets a new
sugar-high only through a Fuse release, unless it overrides the version itself.

After a JSX prop that holds an element in braces, such as `render={<Button />}`, the child text is
now colored as JSX text, and the closing tag's name gets the same colors as the opening tag's.
sugar-high 2.4 colored `Open` and the closing `Dialog.Trigger` in
`<Dialog.Trigger render={<Button />}>Open</Dialog.Trigger>` as class names.

A name used as an operand, such as `a` in `"<div>" + a`, is now colored as an identifier. sugar-high
2.4 colored it as a property.
