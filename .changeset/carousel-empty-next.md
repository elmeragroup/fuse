---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A carousel with no slides disables Previous and Next once it has measured its viewport, whatever its page. Next used to stay enabled, and each press asked for a page past the last one, through `onIndexChange` in React and `RequestedIndex` in Effect. Previous stayed enabled on a page past the first. In React this also holds while a Suspense boundary in the viewport that showed its slides suspends again. The server's HTML shows Next enabled.
