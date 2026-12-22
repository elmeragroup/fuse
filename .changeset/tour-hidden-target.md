---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

`Tour` keeps its popup, spotlight and ring in place when the page hides the shown step's element, as React does with a suspended or inactive tree. They jumped to the top left corner before. In `fuse-effect` the popup also stays in place when the element leaves the page. There it still shows in the corner for one or two frames each time the element hides or leaves.
