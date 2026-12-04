---
"@elmeragroup/fuse": minor
---

`TimelineList` is now `Timeline`, and it gains a row of badges above an event's title. The default
dot is a whole 8px.

- `Timeline.Badges` is a wrapping row of badges. Render it first in a `Timeline.Content`, before the
  `Timeline.Title`. Each row is at least the title's 22px line, and a one-line badge centers on it.
  A label too long for the column wraps inside its badge and makes its row taller, while the mark
  stays on the first line, beside a shorter badge that stays centered on it. A row that is
  `hidden`, or whose badges are all `hidden` or not rendered yet, as under a pending `Suspense`
  boundary, takes no room, and the part after it leads. In a wide alternate list the row lines up at the end on the Items whose
  body sits before the rail.
- `Timeline.Badge` is a `Badge` for that row. It takes Badge's props, but `size` only takes `sm`
  and `default`, the sizes that fit the 22px line. A badge with `hidden` takes no room in the row; one hidden by a
  class such as `hidden md:inline-flex` keeps its line.
- In a vertical or alternate list each mark centers on its Item's leading line: a Badges row, a
  Title, a Time or a Description. A `Timeline.Time` or `Timeline.Description` with no shown part before it in a
  `Timeline.Content` now takes the title's 22px line, unless its own `leading-*` class sets another.
  In a horizontal list the mark still starts at the text's start.
- The default dot is 8px, in place of 8.75px, so a dot that starts on a pixel draws as a sharp
  circle. At dot size the error square is 6px, turned 45°, so its box is whole and its edges are
  diagonal, and the current mark's inner dot is 2px.
- In browsers that support CSS `round()`, the list rounds four lengths at any root font size: the
  lane to an even pixel, the rail gap to a whole one, the distance from the Item's start to the
  mark's center up to a whole one, and the current mark's inner dot down to an even one. In a
  vertical or alternate list the connector above each mark is then whole too, so the mark's box
  sits a whole number of pixels below its Item's start.

**Breaking:**

- The component is renamed. Import it from `@elmeragroup/fuse/timeline` in place of
  `@elmeragroup/fuse/timeline-list`, as `Timeline` in place of `TimelineList`, so
  `TimelineList.Root` becomes `Timeline.Root` and so on for every part. Each props type drops
  `List` the same way, such as `TimelineRootProps` in place of `TimelineListRootProps`.
- Every `data-slot` drops `-list`: `timeline-list` becomes `timeline`, `timeline-list-item`
  becomes `timeline-item`, and so on for each part. A host stylesheet or test that selects a slot
  needs the new names.
- The docs page moves to `/components/timeline`. The old address redirects there.
