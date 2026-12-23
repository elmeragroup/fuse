---
"@elmeragroup/fuse": patch
---

A live line chart's `Table`, `Badge` and `YAxis` hydrate without an error when their code loads after the feed has moved on. React threw the server's HTML away and drew the part again, so the table's button lost the focus.
