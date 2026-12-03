import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** `apps/docs`. */
export const docsRoot = path.join(here, "../..");

/** The workspace root. */
export const repoRoot = path.join(docsRoot, "../..");

/** `packages/fuse`. */
export const fuseRoot = path.join(repoRoot, "packages/fuse");

/** `packages/fuse/src`. */
export const fuseSrc = path.join(fuseRoot, "src");

/** `packages/fuse-core/src`, which Fuse imports as `@elmeragroup/fuse-core/<path>` and which mirrors Fuse's layout. */
export const coreSrc = path.join(repoRoot, "packages/fuse-core/src");

/** The library's source roots, as the recipe walks read them. */
export const librarySources = { fuse: fuseSrc, core: coreSrc } as const;

/**
 * Resolves `tailwindcss/theme.css`, the default theme whose variables Fuse's Tailwind classes read,
 * as the library package resolves it.
 *
 * @returns The file's absolute path.
 */
export function tailwindThemeCss(): string {
  return createRequire(path.join(fuseRoot, "package.json")).resolve("tailwindcss/theme.css");
}

/** The tsconfig the generator opens to resolve library types. */
export const fuseTsconfig = path.join(fuseRoot, "tsconfig.json");

/** Everything the generator writes under `src`. */
export const generatedDir = path.join(docsRoot, "src/generated");

/** The docs catalog, which the generator writes and `reconcile-markdown.ts` reads. */
export const catalogFile = path.join(generatedDir, "catalog.json");

/** The folder Next serves at the site root. */
export const publicDir = path.join(docsRoot, "public");

/** Static markdown endpoints, served from `/components/<slug>.md`. */
export const markdownOutDir = path.join(docsRoot, "public/components");

/**
 * The file a document's markdown endpoint is served from, `<href>.md` under `public`.
 *
 * @param href - The document's site-relative href, such as `/components/button`.
 * @returns The absolute path of its `.md` file.
 */
export function markdownEndpointFile(href: string): string {
  return path.join(publicDir, `${href}.md`);
}

/** The `(docs)` route group, where every nav destination must have a `page.tsx`. */
export const docsRouteGroup = path.join(docsRoot, "src/app/(docs)");

/** The `(studio)` route group, where every studio page must have a `page.tsx`. */
export const studioRouteGroup = path.join(docsRoot, "src/app/(studio)");

/**
 * The component route directories. Each holds the component's authored `page.mdx` and
 * its co-located `demos/`.
 *
 * `src/lib/docs-route-files.ts` encodes the same `src/app/(docs)/components/<slug>/`
 * layout as a cwd-relative path (`DOCS_ROUTES`), because it resolves route files at
 * render time rather than from this module's URL. Moving the route group means changing
 * both.
 */
export const componentRoutesDir = path.join(docsRouteGroup, "components");

/** The generated site-root `llms.txt` index. */
export const llmsTxtFile = path.join(docsRoot, "public/llms.txt");

/** Repo host base for **View source** links. */
export const REPO_BLOB_BASE = "https://github.com/elmeragroup/fuse/blob/main";

export function repoRelative(absolutePath: string): string {
  return path.relative(repoRoot, absolutePath).split(path.sep).join("/");
}
