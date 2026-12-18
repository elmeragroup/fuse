---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A horizontal `Tabs` list wider than its container now scrolls sideways in its own box. It used to
run past the container and make the page scroll sideways, as five one-word tabs did in a 320px
pane. A list that fits keeps its width. The list shows the browser's scrollbar, the pointer path
to a hidden tab without a sideways wheel. A scrollbar that takes room, as on Windows or with a
mouse on macOS, adds its height to the list while the list overflows, and the tabs keep theirs.

The list scrolls where the Root is narrower than its tabs. Stretched across a block, a flex column
or a `minmax(0, 1fr)` grid track, the Root is as wide as its container, so the list scrolls there.
As a flex row's item, or a grid item in a `1fr` track, the Root is still at least as wide as its
tabs and runs past a narrower container. Give it `min-w-0` there so the list scrolls, and give a
flex row's item or grid item that wraps the Root, such as a `Card`, `min-w-0` too. A Root that does
not stretch, under `items-start` or `justify-items-start`, is as wide as its tabs. Give it `w-full`
there.

The list scrolls the selected tab into view at load and when another tab is selected, and a tab into
view as it takes focus. When the list or a tab resizes, it scrolls the tab it last scrolled to back
into view, until the user scrolls the list. It never scrolls the page.

A vertical list is at most the larger of 128px and half the root's width, and its labels wrap. A
word longer than the list breaks anywhere. The panel beside it used to shrink to a sliver next to a
long label, about 70px of a 320px pane.

A consumer sees these changes:

- A horizontal list no longer centers its tabs along its width. Its tabs fill it, so a list as
  wide as its tabs looks the same. Leave `justify-*` off a list that can overflow, since a centered
  list that overflows would push its first tabs past the start edge.
- A horizontal tab no longer stretches with its list. It is at least as tall as before, and a
  taller `h-*` class on the tab sets its height and the list grows with it. A taller list keeps the
  tabs' height, centers a default list's tabs vertically and sets a `line` list's tabs on its
  bottom edge, so the underline stays there. A list that a flex row stretches takes the row's
  height in the same way, where it used to keep `--control-h-md`.
- Size a horizontal list's track with a `min-h-*` class, not `h-*`, so the list can grow to fit a
  scrollbar that takes room. A fixed height can leave it too little, and the scrollbar then clips
  the tabs.
- A horizontal list clips what a tab draws past the list's padding, such as a badge pinned above
  the tab.
- A horizontal `line` list's box is 2px taller, for the underline of its active tab, under a
  negative margin of 2px, so the list takes the same room in the layout. With no scrollbar that
  takes room, the underline ends 1px above a `border-b` drawn on the list, where it used to cross
  the border by 0.5px.
