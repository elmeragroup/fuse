---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

A `Link` with a direct `svg` child marked `data-icon="inline-end"` or `data-icon="inline-start"` now
wraps its text like any link, so a long one stays inside its paragraph. The icon stays on the line of
the word beside it. A `truncate` link cuts only its text, so its icon stays whole beside the ellipsis.
The icon draws a square `--link-icon-size` wide, and `--link-icon-size` defaults to `1em`.

**Breaking:** the icon is out of the flow, and the link keeps the icon's room in `::after`, or
`::before` for a start icon. A stretched link that covers its card with `after:` sets `static` and
stretches the other pseudo-element, such as `static before:absolute before:inset-0` beside an end
icon. That holds for a link with one icon that does not truncate. A truncated link's icon moves to
the card's edge. On a link with icons on both sides, the icon whose pseudo-element stretches loses
its room and draws outside the link. An `inline-flex`, `flex` or `grid` link draws its icon over its
text, so drop that class. A `size-*` class on the icon larger than `--link-icon-size` takes the
`0.25em` gap, then overflows its room and draws the icon low, so size the icon with
`--link-icon-size` on the link, such as `[--link-icon-size:1.25em]`. The link is positioned, so it
can paint over a sticky header that comes before it in the document and has no `z-index`, and the
header needs one.

Put the icon against its word with no space, because a space there can leave the icon alone on a
line. Keep it the link's last visible child, or its first, because visible text after an end icon
runs under it. The icon centers in a line of the link's own line height, so a taller line, such as
one with a tall inline box, lifts it above its word. Right to left, in a scroll container that is
not positioned, the icon does not scroll or clip with its text, so give the container `relative`.
The padding on a `truncate` link's icon side belongs to the icon, and an important Tailwind padding
utility or a host's unlayered padding rule there must leave room for the icon and its `0.25em` gap.
A truncated link's icon stays whole when the link's line is at least as tall as the icon.
`overflow-wrap: anywhere`, `overflow-wrap: break-word` or `word-break: break-all` on the link or an
ancestor can move the icon off its word's line or past the container. To break a long URL or word,
set `overflow-wrap: normal` and `word-break: normal` on the link and put a `<wbr>` element between
its pieces, such as after each `/` inside it. Keep no `<wbr>` between the icon and the piece beside
it, after the last piece for an end icon or before the first for a start icon, because a break there
moves the icon off its word.
