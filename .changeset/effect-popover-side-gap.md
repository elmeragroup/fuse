---
"@elmeragroup/fuse-effect": patch
---

On a page with a `border-box` reset, such as Tailwind's preflight, an Effect UI `Popover` or `PopoverInfoButton` on the trigger's left or right that fills the room on that side no longer covers the trigger. It keeps its `sideOffset` gap and reaches the collision padding at the viewport's edge, or flips to another side, as in React and as on the standalone stylesheet.

On such a page, a popover with a `"shift"` side or `sticky` that fills the viewport now stays inside the collision padding. On the trigger's left in a left-to-right page, or its right in a right-to-left page, a `sideOffset` larger than `collisionPadding` now scrolls the page by the difference, as on the standalone stylesheet (#1604).
