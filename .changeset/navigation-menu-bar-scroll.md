---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The list of a horizontal `NavigationMenu` that opens a popup is a bar, which now scrolls sideways in
its own box from its start edge when it is wider than its container. Its first items used to sit
out of reach past the container's start. An `inline` Root's list does not scroll.

The bar scrolls its active link into view at load and when another link turns active. It also
scrolls a trigger or link into view as it takes focus. When the bar or one of its items resizes, as
when the bar first shows, it shows the item it last scrolled to again, until the user scrolls the
bar. It never scrolls the page.

A link directly in a `NavigationMenu.Item` of the bar keeps one line, as a trigger does. A link at
the triggers' height elsewhere grows taller when its label wraps, where the label used to spill out
of its box. In React Fuse that is a link in an `inline` Root's horizontal list, and in fuse-effect a
link drawn with `box: "bar"` in `NavigationMenuInline` or in a vertical menu.

A consumer sees these changes:

- The Root shrinks with its container. A wrapper around it in a flex row needs `min-w-0` for the
  bar to scroll.
- A bar that fits is 4px wider, and its items sit 2px in from its edges, to leave room for the
  focus ring.
- The bar centers its items while they fit. Leave `justify-*` off its List, since a bar that
  overflows would push its first items past the start edge. Give the first `NavigationMenu.Item`
  `ms-0` to start-align a bar that fits, or the last `NavigationMenu.Item` `me-0` to end-align it.
- Where the scrollbar takes room, as on Windows or with a mouse on macOS, a bar that overflows is
  taller by the scrollbar's height.
