---
"@elmeragroup/fuse": patch
---

When a `DataTableFilter.Root` holds two `DataTableFilter.Bar`s, one can now unmount without breaking the other. Before, `actions.edit` stopped opening a chip's editor and Clear lost focus. With both on screen, each Trigger now opens the menu below itself and gets focus back when the menu closes. A Value in the first bar still opens its editor below the second.
