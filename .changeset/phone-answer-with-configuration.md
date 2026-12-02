---
"@elmeragroup/fuse": patch
---

Fixed a `PhoneNumberField` case where updating `metadata` while echoing a paste in national format
left the paste pending even though the field already showed it. A later `countryCode` change now
makes a new pick in that case.
