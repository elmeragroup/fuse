---
"@elmeragroup/fuse": patch
---

An open overlay with `container={ref}` shows in the ref's element even when that element mounts after the overlay, such as a panel that shows once its data has loaded. When another element replaces it, the overlay moves there, except an open `Select`, which closes. A `Popover`, `Dialog` or `Toast.Viewport` used to stay missing until something rendered it again, and a `Dialog` still stopped the page from scrolling. This also holds when the element is server HTML that hydrates later, sits in an `Activity` that shows later, or was hidden by a Suspense boundary.
