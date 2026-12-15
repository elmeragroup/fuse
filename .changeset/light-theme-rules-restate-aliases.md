---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

A light theme rule in `themes.css` now declares `--destructive` and `--destructive-foreground`, as
the dark rules already do. Both default to `var(--error)` and `var(--error-foreground)`. A host
that overrides `--error` or `--error-foreground` on a nested theme scope now gets the same
colors for the destructive pair inside it in light themes. Before, the pair kept the document's
error colors there. An override on the document element already reached the pair.

**Breaking:** a light theme element no longer takes a `--destructive` or `--destructive-foreground`
value from an ancestor or from a rule that weighs less than its theme rule, which was already the
case in dark themes. A `:root { --destructive: … }` rule, for example, no longer reaches a branded
light document, because the branded theme rule outweighs it. Set the pair on the element that
carries the theme attributes, with a selector that ties or outweighs the theme rule and comes after
`themes.css`.
