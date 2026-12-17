---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A Select option with a long label, such as an email address, now wraps inside its row instead of
running under the check mark and past the popup's edge. A long selected value or placeholder ends in
an ellipsis in the trigger, and the trigger no longer grows wider than its block container. In a
flex row beside other controls, add `min-w-0` to the trigger, or to a SelectField's `className`, so
a long value ends in an ellipsis instead of pushing the row wider.
