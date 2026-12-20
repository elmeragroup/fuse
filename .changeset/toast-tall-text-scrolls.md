---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A toast taller than its share of the window, such as one with a long description on a phone at 200% text, now scrolls its text inside the toast, so the expanded stack fits the window and every toast's title and close button stay on screen. The window is shared between the toasts shown now, so a lone toast has all of it, a closing toast keeps its share until it is removed, and a share never falls below a title line and two description lines. Where the shown toasts at that floor are taller than the window, the expanded stack still passes the window's top edge: three tall toasts do so where their 4rem of text each, their padding and the two gaps between them are taller than the window less one gutter. Its text scrolls by touch, wheel or keyboard, and the toast's content is a Tab stop with a focus ring only while it overflows. A toast that fits keeps its size, its swipe and its Tab order, and a swipe exclusion or `tabindex` you set on the content stays. In fuse-effect, a toast's timeout keeps running while a finger scrolls its text, so it can close under the finger.
