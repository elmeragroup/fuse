/**
 * Which demos are Live code: every demo of a component page, the Code view, and nothing on a
 * Guidelines, pattern, handbook or block page. The loader (`next.config.ts`'s Turbopack rule), its
 * Vite twin for the tests, the demo frame and the `/demo-source` route all ask here, so they cannot
 * disagree. Node imports this module by stripping types, so it keeps to erasable syntax.
 */

/**
 * A component demo's module path, as Turbopack and Vite name it. A Vite id with a query, such as
 * the tests' `?original`, does not match, so that import keeps its source.
 */
export const LIVE_CODE_DEMO_PATH = /(?:^|\/)src\/app\/\(docs\)\/components\/[^/]+\/demos\/[^/?]+\.tsx$/u;

/**
 * Whether the loader rewrites a module for Live code.
 *
 * @param path - The module's path or Vite id.
 * @returns Whether it is a component demo.
 */
export function isLiveCodeDemo(path: string): boolean {
  return LIVE_CODE_DEMO_PATH.test(path);
}

/** A component page's route under the `(docs)` route group: `components/<slug>`, and nothing deeper. */
const COMPONENT_PAGE_ROUTE = /^components\/[^/]+$/u;

/**
 * Whether a page's demo frames are Live code: a stage editor, and the edited source in the Code view.
 *
 * @param route - The page's route under the `(docs)` route group, such as `components/button`.
 * @returns Whether the route is a component page, the Code view; a Guidelines page below it is not.
 */
export function hasLiveCode(route: string): boolean {
  return COMPONENT_PAGE_ROUTE.test(route);
}
