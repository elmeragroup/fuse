---
"@elmeragroup/fuse": patch
---

Typing in a server-rendered `DateField`, `DatePicker`, `DateRangePicker` or `DateInput` before React hydrates it no longer discards the page's tree and the text in its other inputs. The segments take focus from the first paint and take typing once hydrated. A digit typed before that is not kept.
