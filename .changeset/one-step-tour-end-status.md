---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

The docs of the tour's `end` event now say that a run started with `startStep`, or with `Start` and
`mode: "step"` in Effect, always reports a `null` status, even when `dismiss` or a finished task
ended the run and gave the tour a status.
