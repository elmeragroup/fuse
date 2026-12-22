---
"@elmeragroup/fuse": patch
---

The loading toast of a toast manager's `promise()` now closes when the `error` function throws. It used to spin until someone closed it. The returned promise still rejects with the error the function threw.
