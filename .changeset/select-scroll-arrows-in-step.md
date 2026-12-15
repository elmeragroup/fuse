---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Select`'s scroll arrows now follow a list that changes while the popup is open. When options
load into an open popup, the scroll-down arrow shows without a scroll. When the list no longer
overflows, because options left it or the popup grew until every option fits, `Select` removes the
arrow, which no longer covers the last row. When an arrow appears over the end where the focused
option sits, the list scrolls that option clear of it. Where no arrow shows, Fuse does not scroll
the focused option. To update the arrows, Fuse dispatches a `scroll` event on the list.
`@elmeragroup/fuse` keeps that event from `Select.Content`'s `onScroll`, which it calls only when
the list scrolls.
