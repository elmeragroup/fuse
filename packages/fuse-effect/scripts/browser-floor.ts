/**
 * The oldest browser versions `@elmeragroup/fuse-effect` supports: per engine, the later of Fuse's
 * CSS floor and the first release with the Popover API, which the kit's dialog portal needs to
 * leave a transformed or clipping ancestor for the top layer. `test/browser-floor.test.ts` derives
 * it again from `@mdn/browser-compat-data`.
 */
export const BROWSER_FLOOR = { chrome: "114", safari: "17", firefox: "128" } as const;
