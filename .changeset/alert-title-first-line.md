---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

An Alert without a description puts its icon and its action on the first line of a title that wraps, as an Alert with a description already put its icon. They used to sit beside the middle of the title, which at 200% text left the icon between lines. A one-line title keeps its look, and the action centers on it whether its label is text, an icon and text, or an icon alone. An `items-*` class on the Alert still sets its alignment, and an Alert with a description, or with content that holds no title, keeps its layout.
