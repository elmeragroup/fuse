---
"@elmeragroup/fuse": patch
---

Fuse is now tested with `d3-array` 3.2.5, `d3-shape` 3.2.1 and `libphonenumber-js` 1.13.16, and
publishes `^3.2.5`, `^3.2.1` and `^1.13.16` for them.

d3-array 3.2.5 fixes a nice domain whose lower bound rounded inward and left out the smallest
value. For data from 0.9299999999999999 to 0.93014 at five ticks, the domain started at 0.93, above
the smallest value, and now starts at 0.92995. A chart's value axis over such data now covers it.

libphonenumber-js 1.13.16 formats some national numbers differently. With `outputFormat="national"`,
the German input `015411234567` submits `015411 234567` where 1.13.13 gave `15411234567`, so code
that stores or compares the national string sees the new format. The published range is a caret,
so fresh installs already resolve it.
