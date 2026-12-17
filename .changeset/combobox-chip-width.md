---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Combobox chip with a long text label, such as an email address, no longer grows past the chips
box and takes its remove button with it. The chip stops at the chips box's width, its label ends in
an ellipsis, and the remove button stays at the chip's end. A chip whose label is markup renders it
as passed, so give its text the `truncate` class, on an element directly in the chip or inside a
flex wrapper at the chip's start.

More text labels now name the chip's remove button. In `@elmeragroup/fuse`, a label of several
text parts, such as `{first} {last}`, names it "Remove Ada Lovelace", where it used the item's value
or `itemToStringLabel`. In `@elmeragroup/fuse-effect`, a `chipRow` label of strings replaces the
item's label in the name. A text label now sits in its own `combobox-chip-label` span, so
`getByText` on it returns that span, not the chip. A test that queries the old name, or looks for
the remove button inside the element `getByText` returns, needs updating.

A chip no longer centers its content. A chip given a width starts its content at its start, and a
text label fills the width, so the remove button stays at the chip's end. To center the content,
add `text-center` to a chip with a text label, or `justify-center` to one with markup.
