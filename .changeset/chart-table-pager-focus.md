---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The page buttons under a chart's table keep keyboard focus on the first and the last page. Focus used to fall to the page when a press reached either end and disabled the button. A disabled page button now stays in the tab order with `aria-disabled`, as DataTable's page buttons do.
