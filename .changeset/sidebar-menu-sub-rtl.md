---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

Right to left, `Sidebar.MenuSub` now draws its border line on its start side, the right, and
mirrors its 1px offset, so the line sits under the parent row's icon as it does left to right.
Before, the line stayed on the left and the offset kept its left-to-right direction. The offset
follows the sidebar's own direction, so a left-to-right sidebar in a right-to-left page draws as it
does left to right. `Sidebar.MenuSubButton` no longer moves itself 1px; the list's padding keeps
it in place.
