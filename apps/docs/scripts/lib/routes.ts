/**
 * Nav-destination verification.
 *
 * The Components group is derived from the route directories the generation pass globbed,
 * so it cannot point at a missing page. The Overview, Foundations and Handbook groups are *authored* in
 * `src/lib/pages.ts`, and this is what stops one of them from shipping a 404 in the SideNav:
 * every authored entry must have a `page.tsx` or a `page.mdx` under the `(docs)` route group. The studio
 * manifest (`src/studio/registration.ts`) is held to the same rule under the `(studio)` route
 * group.
 *
 * The other direction is the publication invariant: {@link routeInventory} lists every page route
 * the two route groups hold, by the route rules of `src/lib/page-routes.ts`, and the catalog check
 * (`catalog.ts`) holds each published href to one catalog document with sections. A page file
 * nothing lists, such as a stray `page.ts`, fails generation. Guidance discovery reads the same
 * inventory.
 *
 * The existence probe is a parameter so the invariant is provable without moving a real
 * route out of the way (`test/docs-pipeline.test.ts`).
 */

import * as Effect from "effect/Effect";
import { existsSync } from "node:fs";
import path from "node:path";

import type { PageRoute } from "../../src/lib/page-routes.ts";
import { pageRoutes } from "../../src/lib/page-routes.ts";
import { STATIC_PAGES } from "../../src/lib/pages.ts";
import type { StaticPage } from "../../src/lib/pages.ts";
import { STUDIO_PAGES } from "../../src/studio/registration.ts";
import type { StudioPage } from "../../src/studio/registration.ts";
import type { DocsFileUnreadable } from "./file-reads.ts";
import { listFolder } from "./file-reads.ts";
import { docsRouteGroup, studioRouteGroup } from "./paths.ts";

/** Answers whether a route file exists. */
export type RouteProbe = (routeFile: string) => boolean;

/**
 * Where an authored nav entry's route module may live: a `page.tsx`, or a `page.mdx` whose prose
 * the generation pass also reads as data (`prose-page.ts`).
 */
export function staticRouteFiles(href: string): readonly [tsx: string, mdx: string] {
  return [path.join(docsRouteGroup, href, "page.tsx"), proseRouteFile(href)];
}

/** Where an authored nav entry's MDX route module lives, when it has one. */
export function proseRouteFile(href: string): string {
  return path.join(docsRouteGroup, href, "page.mdx");
}

/** The authored nav entries with no route module, in manifest order. */
export function missingNavRoutes(
  pages: readonly Pick<StaticPage, "href">[] = STATIC_PAGES,
  probe: RouteProbe = existsSync
): readonly string[] {
  return pages.map((page) => page.href).filter((href) => !staticRouteFiles(href).some((file) => probe(file)));
}

/** Where a studio page's route module has to live. */
export function studioRouteFile(href: string): string {
  return path.join(studioRouteGroup, href, "page.tsx");
}

/** The studio pages with no route module, in manifest order. */
export function missingStudioRoutes(
  pages: readonly Pick<StudioPage, "href">[] = STUDIO_PAGES,
  probe: RouteProbe = existsSync
): readonly string[] {
  return pages.map((page) => page.href).filter((href) => !probe(studioRouteFile(href)));
}

/**
 * The page routes of the route groups, each a group's route record with the group's folder.
 *
 * @param groups - The route group folders to scan; tests pass a fixture tree.
 * @returns Each group's page routes (`src/lib/page-routes.ts`), in group order, or the folder that
 *   could not be listed.
 */
export function routeInventory(
  groups: readonly string[] = [docsRouteGroup, studioRouteGroup]
): Effect.Effect<readonly GroupRoute[], DocsFileUnreadable> {
  return Effect.forEach(
    groups,
    (group) =>
      listFolder(group, "recursive").pipe(
        Effect.map((entries) => pageRoutes(group, entries).map((route) => ({ ...route, group })))
      ),
    { concurrency: 1 }
  ).pipe(Effect.map((routes) => routes.flat()));
}

/** A page route and the route group folder it sits in. */
export type GroupRoute = PageRoute & {
  /** The absolute path of the route group folder the route's `folder` is relative to. */
  readonly group: string;
};

/**
 * Every page the docs site publishes beside its landing, blocks previews and private pages: the
 * routes of the `(docs)` and `(studio)` route groups, in path order. Each is a catalog document
 * with sections, which `catalogProblems` checks.
 *
 * @param inventory - The route groups' page routes, from {@link routeInventory}.
 * @returns The hrefs, each once.
 */
export function publishedRoutes(inventory: readonly GroupRoute[]): readonly string[] {
  return [...new Set(inventory.map(({ href }) => href))].toSorted();
}
