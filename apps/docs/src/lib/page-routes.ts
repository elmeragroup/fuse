/**
 * The page routes of an app folder tree, as Next.js routes them. Every reader that turns route
 * folders into published pages reads them here: the publication scan and guidance discovery in
 * the generation pass, the MDX checks' metadata rule, and the demo source route and frame.
 *
 * A folder serves a page when it holds a page file under an extension Next.js reads as a route
 * module (`page-extensions.ts`). Its href is its folder path, with three of Next.js's rules
 * applied at any depth:
 *
 * - a private `_folder` serves no route, nor does anything under it;
 * - a route group `(folder)` adds no URL segment;
 * - a parallel-route slot `@folder` renders inside its parent's page, so a page under it is no
 *   page of its own.
 *
 * A `page.mdx` that serves `/components/<slug>/guidelines` or `/patterns/<slug>` as a page of its
 * own is a guidance page.
 */

import type { Dirent } from "node:fs";
import path from "node:path";

import { PAGE_EXTENSIONS } from "./page-extensions";

/** The files that make a folder a page route: `page` under each extension Next.js routes. */
const PAGE_FILES: ReadonlySet<string> = new Set(PAGE_EXTENSIONS.map((extension) => `page.${extension}`));

/** The Patterns index, which every pattern page sits under. */
export const PATTERNS_HREF = "/patterns";

/** The last route segment of a component's Guidelines page. */
export const GUIDELINES_SEGMENT = "guidelines";

/** What a guidance page's route makes it, with the slug the route names. */
export type GuidanceRoute =
  | { readonly kind: "guidelines"; readonly component: string }
  | { readonly kind: "pattern"; readonly slug: string };

/** What one file under an app folder is to the router. */
export type RouteFile = {
  /** The href it renders at, such as `/patterns/account-switching`. */
  readonly href: string;
  /**
   * `page` for the file that serves its route as a page of its own, and `slot` for a page under a
   * parallel-route slot such as `@aside`, which renders inside the page at `href`.
   */
  readonly role: "page" | "slot";
  /**
   * The guidance page the file is, for a `page.mdx` that serves `/components/<slug>/guidelines` or
   * `/patterns/<slug>` as a page of its own, else `null`.
   */
  readonly guidance: GuidanceRoute | null;
};

/** The file that holds a guidance page. */
const GUIDANCE_FILE = "page.mdx";

/** A Guidelines page's href, which names its component's slug. */
const GUIDELINES_HREF = new RegExp(`^/components/([^/]+)/${GUIDELINES_SEGMENT}$`, "u");

/** A pattern page's href, which names the pattern's slug. */
const PATTERN_HREF = new RegExp(`^${PATTERNS_HREF}/([^/]+)$`, "u");

/** Whether a folder adds no URL segment: a route group such as `(docs)`. */
function isRouteGroup(folder: string): boolean {
  return /^\(.*\)$/u.test(folder);
}

/** Whether a folder is a parallel-route slot such as `@aside`, which adds no URL segment. */
function isSlot(folder: string): boolean {
  return folder.startsWith("@");
}

/**
 * The guidance route an href names: `/components/<slug>/guidelines` or `/patterns/<slug>`, or
 * `null` for any other href. A `page.mdx` serving it as a page of its own is a guidance page; a
 * slot's page renders at it, and its metadata names the same route.
 */
export function guidanceAt(href: string): GuidanceRoute | null {
  const component = GUIDELINES_HREF.exec(href)?.[1];
  if (component !== undefined) return { kind: "guidelines", component };
  const slug = PATTERN_HREF.exec(href)?.[1];
  return slug === undefined ? null : { kind: "pattern", slug };
}

/**
 * What a file is to the router: the one classification of route files that route discovery,
 * guidance discovery, the MDX checks and the docs tests all call.
 *
 * @param file - The file's path relative to an app folder or a route group in it,
 *   slash-separated, such as `patterns/(library)/account-switching/page.mdx`.
 * @returns Its href, with each route group and slot left out, its role and the guidance page it is,
 *   or `null` for a file that is no page file or that sits under a private `_folder`.
 */
export function routeFile(file: string): RouteFile | null {
  const name = path.posix.basename(file);
  if (!PAGE_FILES.has(name)) return null;
  const folders = path.posix
    .dirname(file)
    .split("/")
    .filter((folder) => folder !== "." && folder !== "");
  if (folders.some((folder) => folder.startsWith("_"))) return null;
  const href = `/${folders.filter((folder) => !isRouteGroup(folder) && !isSlot(folder)).join("/")}`;
  if (folders.some(isSlot)) return { href, role: "slot", guidance: null };
  return { href, role: "page", guidance: name === GUIDANCE_FILE ? guidanceAt(href) : null };
}

/** One page route of a folder tree. */
export type PageRoute = {
  /** The href the page serves, such as `/patterns/account-switching`. */
  readonly href: string;
  /**
   * The folder that holds the page file, relative to the tree's root and slash-separated, such as
   * `patterns/(library)/account-switching`. Empty for a page at the root.
   */
  readonly folder: string;
  /** The page file's name, such as `page.mdx`. */
  readonly file: string;
  /** The guidance page it is, or `null` (see {@link RouteFile}). */
  readonly guidance: GuidanceRoute | null;
};

/**
 * Every page route of a folder tree, from its recursive listing.
 *
 * @param root - The tree's root: an app folder, or a route group in it such as `(docs)`.
 * @param entries - Every entry under `root`, as a recursive `readdir` with file types lists them.
 * @returns Each file that {@link routeFile} gives the role `page`, in folder order. Two files may
 *   serve one href, such as a `page.tsx` beside a `page.mdx`, and each is listed.
 */
export function pageRoutes(root: string, entries: readonly Dirent[]): readonly PageRoute[] {
  return entries
    .filter((entry) => entry.isFile())
    .flatMap((entry) => {
      const folder = path.relative(root, entry.parentPath).split(path.sep).join("/");
      const route = routeFile(folder === "" ? entry.name : `${folder}/${entry.name}`);
      return route?.role === "page"
        ? [{ href: route.href, folder, file: entry.name, guidance: route.guidance }]
        : [];
    })
    .toSorted((left, right) => byCodeUnits(left.folder, right.folder) || byCodeUnits(left.file, right.file));
}

function byCodeUnits(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
