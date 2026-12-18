---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A URL, path, email or long compound in a `Heading` or `Text` breaks inside the word when it is wider than its box, instead of running past the box. Text whose words fit wraps as before. A `wrap-*` utility or an unlayered `overflow-wrap` declaration on the `Heading` or `Text` replaces this. A class in `@layer components` does not, because Fuse's utilities come in a later layer.

This applies to a `Heading` or `Text` rendered as `h1` to `h6`, `p`, `div` or `li`. A `Span`, and a `Heading` or `Text` rendered as another element, such as `span`, `strong` or `a`, set no wrap of their own and inherit `overflow-wrap` from the text around them. Inside a `Text`, a word that does not fit breaks. Inside a part that breaks anywhere, such as a RadioGroup option, `Field.Label`, a Dialog title or a DropdownMenu label, it breaks anywhere, so the part still shrinks below the word. A `Timeline.Title` breaks anywhere, as `Timeline.Content` does.

A block `Heading` or `Text` still holds its longest word in its minimum width, so a parent that sizes to its content does not shrink below that word. Inside such a part, such as `Timeline.Content` or the `Card.Content` of a horizontal Card, set `wrap-anywhere` on the `Heading` or `Text` to let the part shrink. A flex or grid item takes its content's minimum width too, so give an item that must shrink `min-w-0`, and the word breaks at the item's width.

A `Span` with `truncate` now truncates in running text. It becomes an inline block no wider than its paragraph, so a long one moves to its own line and ends in an ellipsis there. In Chrome and from Safari 17 it clips across only, so accents above the line and a `Link`'s underline below it stay in view at a tight line height. Safari 16 clips it in both directions, so there a tight line height cuts off the accents and the underline. The line can break before the `Span`, so keep brackets and quotes inside it. A `Span` that is a `Link`'s direct child takes the `Link`'s underline, so put a `strong` or other emphasis inside the `Span`, not between the `Link` and the `Span`. When the `Span` and the text around it share a font size, the `Span`'s text sits half the difference between the two line heights below the words beside it: 1px in 16px body text and 5px under a loose line height. A `Span` in a flex row or with `display: block` truncates as before, and a flex item still shrinks.

`Text`'s `truncate` needs a box of limited width that holds the text inline, such as the default `p`, a flex or grid item or a table cell. A `Text` that is itself a flex or grid container clips its text without an ellipsis. A `Text` rendered as a `span` in running text does not clip, so use `Span` there.
