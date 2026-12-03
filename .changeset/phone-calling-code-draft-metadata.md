---
"@elmeragroup/fuse": patch
---

A `PhoneNumberField` draft typed with its country's calling code and no `+`, such as `46701234567`
in Sweden, now keeps its digits when `metadata` changes and the country stays available. It shows
and submits what typing it under the new metadata gives. Before, the field read it again as an
international number, so with `outputFormat="raw"` it showed and submitted `701234567`.
