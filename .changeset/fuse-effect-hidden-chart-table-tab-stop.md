---
"@elmeragroup/fuse-effect": patch
---

In Chromium, before the client runs, Tab no longer stops on the scroll container of a chart's
collapsed data table. The server's HTML now writes `tabindex="-1"` on that container, as React
Fuse does. Showing the table still moves focus to it and keeps it in the Tab order.
