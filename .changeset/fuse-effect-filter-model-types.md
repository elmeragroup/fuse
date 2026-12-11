---
"@elmeragroup/fuse-effect": minor
---

`@elmeragroup/fuse-effect/data-table-filter` exports core's filter model under React Fuse's names:
the types `FilterValue`, `IsoDate`, `FilterKind`, `FilterOperator`, `OperatorTarget` and
`DatePresetKey`, and `OPERATORS`. `DataTableFilter.FilterEntry` is also a type, one item of
`State["filters"]`, so a host can name the values its state, intents and slots carry.
`parseColumnFilters` parses applied filters from untrusted input, such as a URL, against the map
`fields` returns.
