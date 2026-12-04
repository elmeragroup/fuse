// This file is the source entry for `@elmeragroup/fuse/span`. It contains only explicit named re-exports,
// with no `export *`, local declarations or directives. The exports and barrel generators read this file, so
// change `package.json#exports` and `src/index.ts` only through them. `spanVariants` is public.
export { Span } from "./components/span/span";
export type { SpanProps } from "./components/span/span";
export { spanVariants } from "@elmeragroup/fuse-core/components/span/span-variants";
