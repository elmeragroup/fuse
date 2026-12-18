---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

An Emoji face keeps its width in a flex row. Text that wraps beside it used to squeeze a `size-8` face to about 11px. A face with no size class and no `width` or `height` attribute is now `1em` square, the size of the text around it, where it used to fill its container. A consumer's `size-*`, `w-*` or `shrink` class still wins, and a `width` or `height` attribute still sizes the face.
