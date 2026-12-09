/**
 * Reading a demo's source at render time.
 *
 * A demo is one file: the page imports it as an ordinary ESM module — that is the live
 * render — and the frame reads the very same file from disk to display its source. There
 * is no extraction step and no registry between the two, so the code a reader copies is
 * byte-for-byte the code that produced the stage above it.
 *
 * Server-only: the read happens while the page is prerendered, so the source region is part
 * of the static HTML and no demo source is shipped as client data. The read is synchronous: Cache
 * Components prerenders synchronous I/O and counts an awaited file read as uncached data.
 */

import { readdirSync, readFileSync } from "node:fs";
import type { Dirent } from "node:fs";
import path from "node:path";

import { normalizeDemoSource } from "./docs-model";
import { DOCS_ROUTES_DIR, docsRouteFile } from "./docs-route-files";
import type { DocsRouteFile } from "./docs-route-files";
import { pageRoutes } from "./page-routes";

export type DemoSource = {
  /** Verbatim demo source, trailing whitespace trimmed; `DocsCodeBlock` highlights it. */
  source: string;
};

/** Where a demo file lives: the page that renders it, and the file in its `demos/`. */
export type DemoLocation = {
  /**
   * The page's href without its leading slash, such as `components/button`,
   * `components/button/guidelines` or `patterns/loading`. Its folder under the `(docs)` route group
   * may hold a route group more, which {@link demoFile} finds through the route inventory.
   */
  route: string;
  file: string;
};

/** The route folder under `(docs)` of each page href, without the leading slash, read once. */
let docsFolders: ReadonlyMap<string, string> | null = null;

/** The route folders of a tree's pages, by href without the leading slash. */
function routeFolders(routesDir: string, entries: readonly Dirent[]): ReadonlyMap<string, string> {
  return new Map(pageRoutes(routesDir, entries).map(({ href, folder }) => [href.slice(1), folder]));
}

/**
 * The folder under `(docs)` that holds a page's route file. It differs from the href when the page
 * sits in a route group, as `patterns/(library)/account-switching` does for
 * `patterns/account-switching`. A route the inventory does not publish keeps its href.
 *
 * @param route - The page's href without its leading slash.
 * @returns The folder's path under the `(docs)` route group.
 */
export function pageFolder(route: string): string {
  docsFolders ??= routeFolders(DOCS_ROUTES_DIR, listTree(DOCS_ROUTES_DIR));
  return docsFolders.get(route) ?? route;
}

/**
 * The demo file a location names: the file in the `demos/` folder beside the page's route file.
 *
 * @param location - The demo's page and file.
 * @returns The file's absolute and repo-relative paths.
 */
export function demoFile({ route, file }: DemoLocation): DocsRouteFile {
  return docsRouteFile(pageFolder(route), DEMOS_FOLDER, file);
}

function listTree(root: string): readonly Dirent[] {
  return readdirSync(root, { recursive: true, withFileTypes: true });
}

/**
 * Reads one demo file of a docs page.
 *
 * A page that names a demo the directory does not hold is a build failure: this runs
 * during prerendering, so the throw fails `next build` with the path it looked for
 * instead of rendering a frame with an empty source region.
 */
export function readDemoSource({ route, file }: DemoLocation): DemoSource {
  const location = demoFile({ route, file });
  let raw: string;
  try {
    raw = readFileSync(location.absolute, "utf8");
  } catch (cause) {
    throw new Error(
      `Docs page "${route}" renders a demo from ${file}, but ${location.repoPath} does not exist. ` +
        `A demo is one file, imported by the page and read by the frame.`,
      { cause }
    );
  }
  const source = normalizeDemoSource(raw);
  return { source };
}

/**
 * Where the highlighted source of one demo is served: a prerendered route the Code view fetches
 * the first time it shows, so the page itself ships the source as plain text only.
 *
 * @param location - The demo's page route and file.
 * @returns The route's path.
 */
export function demoSourceHref({ route, file }: DemoLocation): string {
  return `/demo-source/${route}/${file}`;
}

/** The folder that holds a page's demos, beside its route file. */
export const DEMOS_FOLDER = "demos";

/**
 * Every demo file of every docs page, read from the route directories, which the source route
 * prerenders one by one: the `.tsx` demos, and the `.ts` modules a block's demos import. A page at
 * any depth keeps its demos in the `demos/` folder beside its route file, so a component page's and
 * its Guidelines page's demos are listed apart. A `demos/` folder counts only beside a page the
 * route inventory publishes (`page-routes.ts`), so a draft's demos in a private folder stay off the
 * site, and a page in a route group lists its demos under its href.
 *
 * @param routesDir - The `(docs)` route group's folder; tests pass a fixture tree.
 * @returns Each demo's location, in route order.
 */
export function demoLocations(routesDir: string = DOCS_ROUTES_DIR): DemoLocation[] {
  const entries = listTree(routesDir);
  const demoFolders = new Set(
    entries
      .filter((entry) => entry.isDirectory() && entry.name === DEMOS_FOLDER)
      .map((entry) => path.relative(routesDir, entry.parentPath).split(path.sep).join("/"))
  );
  return [...routeFolders(routesDir, entries)]
    .filter(([, folder]) => demoFolders.has(folder))
    .toSorted(([left], [right]) => (left < right ? -1 : Number(left > right)))
    .flatMap(([route, folder]) =>
      readdirSync(path.join(routesDir, folder, DEMOS_FOLDER))
        // A block's demos include its plain modules, such as its data, which its Code view shows.
        .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"))
        .toSorted()
        .map((file) => ({ route, file }))
    );
}
