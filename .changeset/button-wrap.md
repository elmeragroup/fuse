---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

`Button`, `ConfirmButton` and `FileTrigger` take a `wrap` prop, and their Effect versions a `wrap`
option. With it, a long label wraps and the button grows taller. Square `icon*` buttons never wrap.

Without `wrap`, a Button wraps as a direct child of a Dialog or AlertDialog footer, `Sheet.Footer`
or `Item.Actions`, and as Toast's action. Effect Dialog has no footer yet (#1556). In
`Item.Actions`, and in the Dialog footer from `sm` up where it lays its Buttons in a row, a Button
shrinks to share the row. It shrinks only when every other element child is a button or a link. A
wrapping Button is no wider than its container. `whitespace-nowrap` keeps one line, and a label
wider than the container runs past the Button's edges; `truncate` clips it. A `min-h-*` class sets
the minimum height, and an unprefixed `h-*` or `size-*` class a fixed height. A prefixed height
below the size's, such as `sm:h-8`, needs `min-h-0` under the same prefix. Fuse sets a wrapping
Button's white space, minimum height, text alignment, overflow wrap, maximum width and icon margins
with no specificity and sets no height, so under the standalone sheet a host's `button` rule can
change them or fix its height.
