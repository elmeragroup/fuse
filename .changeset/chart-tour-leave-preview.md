---
"@elmeragroup/fuse": minor
"@elmeragroup/fuse-effect": patch
---

The chart and tour entries are no longer preview. Their JSDoc drops the sentence that said names
and props could change, and every export of both is tagged `@public` where it was tagged `@beta`.
The growth rule in the same JSDoc stays.

The root barrel of `@elmeragroup/fuse` now exports tour's names, so
`import { Tour, useTour, defineTour } from "@elmeragroup/fuse"` works beside
`@elmeragroup/fuse/tour`. A bundler that tree-shakes unused exports can omit tour from an app that
imports none of it.

Chart stays an opt-in subpath in both packages, `@elmeragroup/fuse/chart` and
`@elmeragroup/fuse-effect/chart`, with its stylesheet at `chart.css`.

In `@elmeragroup/fuse-effect` only JSDoc changes: the chart and tour types it shares with
`@elmeragroup/fuse` carry `@public`.
