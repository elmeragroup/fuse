---
"@elmeragroup/fuse": patch
---

Fuse now builds `styles.css` with Tailwind 4.3.5 and Lightning CSS 1.33.0. The published
`tailwindcss` peer range stays `^4.1`.

A `group-*` or `peer-*` utility's selector now holds its own class inside `:is()`:
`.x:is(:where(.group)[data-empty] *)` is now `:is(:where(.group)[data-empty] .x)`. It matches the
same elements at the same specificity. Code that reads the stylesheet and takes a rule's first
class as its utility now finds the group or peer class instead.

In Chrome 111 to 122 and Safari 16.4 to 17.4, which lack `light-dark()`, a host rule in a lower
layer that colors a Link's underline no longer shows. The Link's rule used to drop there, and now
sets `text-decoration-color: currentColor`. Without such a host rule the underline looks as
before, and newer browsers are unchanged.

`rounded-full` and the other full radii now write `2147483647px` where they wrote `3.40282e38px`.
A radius clamps to the box, so corners render the same.
