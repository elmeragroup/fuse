/**
 * The file extensions Next.js reads as route modules: its defaults, `js`, `jsx`, `ts` and `tsx`,
 * and `mdx` for the authored pages. `next.config.ts` passes them as `pageExtensions`, and the route
 * inventory (`page-routes.ts`) reads the same list, so a route module the site serves is a route
 * the inventory finds.
 */
export const PAGE_EXTENSIONS = ["js", "jsx", "ts", "tsx", "mdx"] as const;
