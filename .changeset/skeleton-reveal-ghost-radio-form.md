---
"@elmeragroup/fuse": patch
---

A `SkeletonReveal` skeleton drawn on the client no longer unchecks a live radio of the same name.
Before, a checked radio in the skeleton's hidden copy of the content joined the live radio's group
as it went into the page, and unchecked the live radio. The copy now sits in a form of its own,
which takes no box, cancels a submit its content asks of it, and resets what a host's own rule for
its forms sets, except custom properties, `::before`, `::after` and `!important` declarations. A
host rule for what a form holds, such as `.checkout form p`, does reach the copy, and
`document.forms` lists that form while the skeleton shows. A skeleton that hydrates from server
HTML keeps the old behavior, because HTML cannot nest a form, and so does a radio whose `form`
attribute names a live form.
