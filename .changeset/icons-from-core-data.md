---
"@elmeragroup/fuse": patch
---

A drawing that defines ids, such as `Contract`, the full Telinet logo, both Gudbrandsdal Energi logos and
`FkasMeter`, now gives every instance ids of its own. Before, every instance shared one set of ids,
so a second instance whose first copy sat inside `display: none` lost its mask or gradient in Chromium.
A caller's `id` on the `<svg>` now also keys the drawing's ids, and two different caller ids always
give different ids, even when one is spelled like the other's escaped form, such as `invoice.2026`
and `invoice_2e_2026`.

`ElmeraIconProps` is now declared by Fuse rather than derived from Phosphor's component props.
It keeps the same props and types, `size`, `color`, `mirrored` and `ref` included, which the API
reference now documents.

`@phosphor-icons/react` is no longer a runtime dependency. The icons draw the same Phosphor path data,
which Fuse now ships itself, with the same markup. An app that imported `@phosphor-icons/react`
through Fuse's dependency must now install it itself.
