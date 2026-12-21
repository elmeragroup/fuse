---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": minor
---

A tour that starts on its own now waits out `autoStartCooldownMs` after a one-step tip of another tour, and after a tour the user left with an outside press. The wait counts from when the step closed, also when another tab or device finished the tour. It used to ignore the tip and to count from when the last step opened, so a tour could open the moment a tip closed.

`TourRecord` has a new optional field, `seen`: when the user last saw a step that changed no progress. The tour's `storage` is now also written, with a new `seen`, when a one-step tip shows and when a run that showed a step ends without a status. A backend that checks records against a strict schema has to accept the field.

`mergeTourRecords` keeps the later `seen` of two records and still picks the winner by `status` and `at`. Merge each saved change with it on your backend. A backend that overwrites the stored record can now lose another device's newer progress to a tip.
