---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A vertical `Timeline` with an Opposite keeps room for the Content at large text. At 200% text in a 320px list the Content keeps at least 40% of each Item, where it shrank to 40px or less, and long text wraps inside the Opposite, which is 1rem to 7rem wide. A list 320px or wider at 100% text keeps the 7rem Opposite. A list in a parent that sizes to its content, such as an `inline-block` or `w-fit` one, keeps the width it had. In such a list a date such as "12 March 2024" stays on one line beside a one-word Title such as "Delivered", and wraps beside one as short as "Paid". A parent that holds the list narrower than its content, such as a `min-content` one or an `auto` grid track beside wrapping text, narrows the Opposite first, down to 1rem, and the date wraps onto more lines.
