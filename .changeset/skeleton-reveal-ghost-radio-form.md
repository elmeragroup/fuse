---
"@elmeragroup/fuse": patch
---

A `SkeletonReveal` skeleton drawn on the client no longer unchecks a live radio of the same name.
Before, a checked radio in the skeleton's hidden copy of the content joined the live radio's group
as it went into the page, and unchecked the live radio. The copy now sits in a form of its own. A
skeleton that hydrates from server HTML keeps the old behavior, because HTML cannot nest a form, and
so does a radio whose `form` attribute names a live form.
