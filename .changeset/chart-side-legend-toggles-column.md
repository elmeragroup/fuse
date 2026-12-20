---
"@elmeragroup/fuse": patch
"@elmeragroup/fuse-effect": patch
---

A chart's `LegendToggleGroup` with `side="start"` or `side="end"` is now a vertical toggle group. Its toggles stack in a column beside the plot, as a side `Legend` does, and ArrowDown and ArrowUp move between them. They ran in one row before, which ArrowLeft and ArrowRight stepped. Where a pie or radar chart's outside labels move a side group under the dial, it stays a centered column there, one toggle per line, so each toggle adds a line to the chart's height. The row it replaces wrapped several toggles onto a line, so a long legend now makes the chart taller there.
