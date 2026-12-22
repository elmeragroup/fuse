---
"@elmeragroup/fuse": patch
---

`DateRangePicker` with a time `granularity` and `shouldCloseOnSelect={false}` reports a half-picked range when the user leaves for a button or field outside. The range takes midnight for an end without a typed time. Before, the inputs showed that range and the form submitted it, but `onValueChange` never ran.
