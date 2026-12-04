// This file is the source entry for `@elmeragroup/fuse/timeline`. It contains only explicit named
// re-exports, with no `export *`, local declarations or directives. The exports and barrel generators read
// this file, so change `package.json#exports` and `src/index.ts` only through them. The recipe stays
// module-private.
export { Timeline } from "./components/timeline/timeline";
export type {
  TimelineBadgeProps,
  TimelineBadgesProps,
  TimelineContentProps,
  TimelineDescriptionProps,
  TimelineIndicatorProps,
  TimelineItemProps,
  TimelineMarkProps,
  TimelineOppositeProps,
  TimelineRootProps,
  TimelineTimeProps,
  TimelineTitleProps,
} from "./components/timeline/timeline";
