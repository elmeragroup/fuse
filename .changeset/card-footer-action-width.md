---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Side-by-side cards in a flex row, or in a grid whose columns keep an automatic minimum such as `1fr`, now leave room for a one-line `Button` in `Card.Footer`. A neighboring card could cover the button and take its click. In a column with a zero minimum, such as the ones Tailwind's `grid-cols-*` utilities make, pass `wrap` to the button.
