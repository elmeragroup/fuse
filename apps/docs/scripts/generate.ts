/**
 * The docs generation pass.
 *
 * Runs before `next build`, `next dev` and `tsrs`. The site's component pages are
 * hand-authored `page.mdx` route files compiled by `@next/mdx`; this pass discovers
 * them by globbing the components route group, reads each page as *data* — its frontmatter,
 * its headings, the `<Demo>` elements it renders — and writes the artifacts that no page
 * owns:
 *
 *   • each component's `api.json`, written *next to its page* and **committed**, so an API
 *     change is a reviewable diff, plus an `<entry>.api.json` beside it for each extra entry
 *     the page documents; a drift check fails when a committed one is stale;
 *   • the component-page manifest the page intros and metadata import, and its client
 *     outline, which the nav, the QuickNav and the site palette import;
 *   • the tokens each component's recipe reads, and the site-wide token reference;
 *   • the `/api/themes` catalog of the 24 legal permutations, plus Figma DTCG files;
 *   • every legal theme's palettes, roles and graded contrast pairs, for the palettes handbook page;
 *   • the locales, density metrics and component index the landing page states;
 *   • the three dark-scheme colors the Open Graph card paints;
 *   • the theme studio's modules (`src/studio/registration.ts`), and its pages' markdown twins;
 *   • `/components/<slug>.md` — the markdown endpoint each page links to;
 *   • `<href>.md`, the markdown endpoint of each authored page written as `page.mdx`, which
 *     `prose-page.ts` reads;
 *   • the guidance outline: each Guidelines and pattern page `guidance-pages.ts` globbed off its
 *     route, with its frontmatter and TOC, which the nav, the view strip and the metadata read;
 *   • `llms.txt`, the site-root AI index;
 *   • the ⌘K search index;
 *   • `src/generated/mdx-type-checks/`, a typed TSX copy of each `page.mdx`'s elements, and the
 *     `mdx-type-checks.ts` entry that imports them, so `tsrs` checks the props each page passes;
 *   • `catalog.json`, the docs catalog: every page the search index lists, each as the sections its
 *     markdown endpoint joins, and the `llms.txt` text;
 *   • and it verifies that every authored nav destination is a real route, and that every route
 *     the site publishes is a catalog document with sections.
 *
 * Demos are not copied or compiled here. A page imports each demo from its source file, and this
 * pass reads that file for the markdown it embeds. Any
 * unresolvable type or undocumented public prop fails this pass, and therefore the docs
 * build.
 */

import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Catalog } from "@elmeragroup/docs-catalog";
import type { CatalogSection } from "@elmeragroup/docs-catalog";
import { resolveThemeCatalog } from "@elmeragroup/fuse/theme-catalog";
import type { ResolvedThemeCatalog } from "@elmeragroup/fuse/theme-catalog";
import type { ApiArtifactDiagnostic, GeneratedApiComponent } from "@elmeragroup/internal";

import { pageAliases, sameAsLinks } from "../src/lib/api-same-as.ts";
import type { ApiAlias, ApiSameAs } from "../src/lib/api-same-as.ts";
import { demoFile } from "../src/lib/demo-source.ts";
import type {
  ApiEntry,
  ApiFunction,
  ComponentOutline,
  ComponentPageEntry,
  DocsComponent,
  DocsDemo,
  PageSection,
  SearchEntry,
  ThemeCatalog,
  TocItem,
} from "../src/lib/docs-model.ts";
import { API_REGEN_COMMAND, normalizeDemoSource } from "../src/lib/docs-model.ts";
import type { GuidanceOutline } from "../src/lib/guidance.ts";
import { patternsInOrder } from "../src/lib/guidance.ts";
import { navGroups } from "../src/lib/nav-groups.ts";
import { typeScaleRows } from "../src/lib/page-data.ts";
import { PATTERNS_HREF } from "../src/lib/page-routes.ts";
import { componentHref, HOME_PAGE, STATIC_PAGES } from "../src/lib/pages.ts";
import { REPO_BLOB_BASE } from "../src/lib/repo-source.ts";
import { studioGeneratedFiles, studioTwinSections } from "../src/studio/registration.ts";
import { generateDocsApiArtifacts } from "./lib/api-artifact.ts";
import { APP_SHELL_ROUTE_SOURCES, readBlockRoutes } from "./lib/block-routes.ts";
import { buildCatalog, catalogProblems, componentReexports, publicationProblems } from "./lib/catalog.ts";
import { resolveComponentPaths, SHARED_ENTRY_PAGES } from "./lib/components.ts";
import type { ApiEntryPaths } from "./lib/components.ts";
import { buildDensityCatalog, renderDensityCatalog } from "./lib/density-catalog.ts";
import { homeSections } from "./lib/docs-home.ts";
import {
  componentInspections,
  docsApiInventory,
  inspectComponentDemos,
  inspectGlobalDocs,
  registeredMdxComponents,
} from "./lib/docs-inspection.ts";
import type { ComponentInspection, DocsApiComponent } from "./lib/docs-inspection.ts";
import { identityComparedParts } from "./lib/element-type-comparisons.ts";
import { DocsGenerationError, ProblemLog } from "./lib/errors.ts";
import { functionReferences } from "./lib/function-reference.ts";
import { openFuseProgram } from "./lib/fuse-program.ts";
import type { FuseProgram } from "./lib/fuse-program.ts";
import { discoverGuidancePages, guidanceOutline, tocOf } from "./lib/guidance-pages.ts";
import type { GuidancePage } from "./lib/guidance-pages.ts";
import { renderLandingFacts } from "./lib/landing-facts.ts";
import { LIVE_CODE_IDENTITY_PARTS } from "./lib/live-code-schemas.ts";
import { renderLlmsTxt } from "./lib/llms.ts";
import { markdownTwinFiles, pruneUnwrittenMarkdown } from "./lib/markdown-pruning.ts";
import type { ViewLink } from "./lib/markdown.ts";
import { componentPropAnchors, componentSections, joinSections, viewLinkLine } from "./lib/markdown.ts";
import { readMdxFiles } from "./lib/mdx-page-checks.ts";
import { mdxTypeChecks } from "./lib/mdx-type-check.ts";
import type { MdxTypeChecks } from "./lib/mdx-type-check.ts";
import { renderOgCardColors } from "./lib/og-card-colors.ts";
import { outerPropDocs } from "./lib/outer-prop-docs.ts";
import type { CatalogPageData } from "./lib/page-data-markdown.ts";
import {
  catalogPageDataMarkdown,
  catalogSectionElements,
  componentsUsedPrint,
  PAGE_DATA_MARKDOWN,
  PAGE_DATA_SECTIONS,
} from "./lib/page-data-markdown.ts";
import { buildPaletteCatalog, renderPaletteCatalog } from "./lib/palette-catalog.ts";
import { partIdentities } from "./lib/part-identity.ts";
import {
  catalogFile,
  docsRoot,
  generatedDir,
  llmsTxtFile,
  markdownEndpointFile,
  publicDir,
  repoRelative,
  coreSrc,
  librarySources,
  tailwindThemeCss,
} from "./lib/paths.ts";
import { proseSections } from "./lib/prose-page.ts";
import type { ProseDemo, ProseDemoLocation } from "./lib/prose-page.ts";
import { loadModule } from "./lib/recipe-values.ts";
import { proseRouteFile, publishedRoutes, routeInventory } from "./lib/routes.ts";
import { buildSearchIndex, renderSearchIndex, searchIndexHrefs } from "./lib/search.ts";
import { collectRecipeTokenSources } from "./lib/sources.ts";
import { renderFigmaThemeCatalog } from "./lib/theme-catalog-figma.ts";
import { buildThemeCatalog, renderThemeCatalog } from "./lib/theme-catalog.ts";
import { buildOtherRoleReference, buildTokenReference, renderTokenReference } from "./lib/token-reference.ts";
import { extractTokens, readColorTokenMapFromFile, readUtilityTokenMapFromFiles } from "./lib/tokens.ts";

const BANNER = "/* Generated by apps/docs/scripts/generate.ts. Do not edit. */\n";

const written = new Set<string>();

/**
 * Writes only when the bytes actually change, and reports whether it had to.
 *
 * `build` regenerates before bundling while turbo may already have run the `generate`
 * task for the root lint; rewriting unchanged files would briefly truncate a module
 * another task is reading. An unchanged run touches nothing.
 */
function writeFile(target: string, contents: string): boolean {
  written.add(target);
  if (existsSync(target) && readFileSync(target, "utf8") === contents) {
    return false;
  }
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, contents, "utf8");
  return true;
}

/** Removes files a previous run left behind, so a deleted demo cannot linger. */
function pruneStale(directory: string): void {
  if (!existsSync(directory)) {
    return;
  }
  for (const entry of readdirSync(directory)) {
    const target = path.join(directory, entry);
    if (statSync(target).isDirectory()) {
      pruneStale(target);
      if (readdirSync(target).length === 0) {
        rmSync(target, { recursive: true, force: true });
      }
      continue;
    }
    if (!written.has(target)) {
      rmSync(target, { force: true });
    }
  }
}

/** What the rendered site reads of one entry a page documents. */
function toApiEntry({ slug, entry }: ApiEntryPaths): ApiEntry {
  return { slug, entry };
}

function buildComponent(
  inspection: ComponentInspection,
  demos: readonly DocsDemo[],
  apiParts: GeneratedApiComponent["parts"],
  functions: ReadonlyMap<string, ApiFunction>,
  tokens: DocsComponent["tokens"]
): DocsComponent {
  const { slug, page, paths } = inspection;
  const [own, ...extras] = paths.apis;

  return {
    slug,
    title: paths.title,
    lede: page.lede,
    apis: [toApiEntry(own), ...extras.map(toApiEntry)],
    sourcePath: repoRelative(paths.sourceFile),
    sourceUrl: `${REPO_BLOB_BASE}/${repoRelative(paths.sourceFile)}`,
    markdownUrl: `/components/${slug}.md`,
    sections: page.sections,
    usage: page.usage,
    composition: page.composition,
    demos,
    parts: apiParts.map((part) => {
      const reference = functions.get(part.name);
      return reference === undefined ? part : { ...part, function: reference };
    }),
    tokens,
  };
}

/** The manifest entry of a component the generation pass just described. */
function toPageEntry(component: DocsComponent): ComponentPageEntry {
  return {
    slug: component.slug,
    title: component.title,
    lede: component.lede,
    sourcePath: component.sourcePath,
    sourceUrl: component.sourceUrl,
    markdownUrl: component.markdownUrl,
    tokens: component.tokens,
  };
}

/**
 * What the shared-entry pages share: the pages each repeats whole, the owner of each repeated
 * part, and every shared-entry page's own part names, which an alias page's search reads.
 */
type SharedParts = {
  readonly aliases: ReadonlyMap<string, ApiAlias>;
  readonly links: ReadonlyMap<string, ReadonlyMap<string, ApiSameAs>>;
  readonly names: ReadonlyMap<string, readonly string[]>;
};

/**
 * Resolves every part of the shared-entry pages to its declaration, in `SHARED_ENTRY_PAGES` order,
 * so `PieChart.Tooltip` names `Chart.Tooltip`, and a page whose namespace holds an earlier page's
 * declarations under the same keys, as `BarChart` holds `Chart`'s, is that page's alias. It reads
 * the entry, not the extractor's facade, and runs before extraction, so an alias page gets no
 * `api.json`. This is the one place either fact is computed.
 */
function sharedParts(fuse: FuseProgram, slugs: ReadonlySet<string>): SharedParts {
  const identities = partIdentities(
    fuse,
    [...SHARED_ENTRY_PAGES.keys()]
      .filter((slug) => slugs.has(slug))
      .map((slug) => {
        // The page's own entry, read through its public module rather than the extractor's facade.
        const [{ entryFile, exportNames }] = resolveComponentPaths(slug).apis;
        return { slug, entryFile, exportNames };
      })
  );
  const pages = [...identities].map(([slug, parts]) => ({ slug, parts }));
  const aliases = pageAliases(pages);
  return {
    aliases,
    links: sameAsLinks(pages.filter(({ slug }) => !aliases.has(slug))),
    names: new Map(pages.map(({ slug, parts }) => [slug, [...parts.keys()]])),
  };
}

/**
 * Reads what the library program says about the pages: the shared parts, the pages that get an
 * API artifact, and the function references. Both passes read one program, opened once per run.
 */
function readLibrary(inspections: readonly ComponentInspection[]) {
  const { fuse, close } = openFuseProgram();
  try {
    const shared = sharedParts(fuse, new Set(inspections.map(({ slug }) => slug)));
    // An alias page repeats its owner's reference, so it has no API artifact of its own.
    const inventory = docsApiInventory(inspections).filter(({ page }) => !shared.aliases.has(page));
    const pages = inspections.flatMap(({ slug }) =>
      resolveComponentPaths(slug).apis.map(({ entryFile, exportNames }) => ({ slug, entryFile, exportNames }))
    );
    return {
      shared,
      inventory,
      functions: functionReferences(fuse, inventory),
      propDocs: outerPropDocs(fuse, inventory),
      identityParts: identityComparedParts(fuse, pages),
    };
  } finally {
    close();
  }
}

/**
 * A page's parts and function references across every artifact it renders, its own entry's first
 * and then each extra entry's, in the order its API reference shows them. A part name is the
 * part's anchor, so two artifacts of one page that name the same part fail the run.
 */
function pageApi(
  slug: string,
  inventory: readonly DocsApiComponent[],
  artifacts: ReadonlyMap<string, GeneratedApiComponent>,
  functions: ReadonlyMap<string, ReadonlyMap<string, ApiFunction>>
) {
  const parts: GeneratedApiComponent["parts"][number][] = [];
  const references = new Map<string, ApiFunction>();
  for (const artifact of inventory.filter(({ page }) => page === slug)) {
    const generated = artifacts.get(artifact.slug);
    if (generated === undefined) {
      throw new Error(`no generated API artifact for "${artifact.slug}" on component page "${slug}"`);
    }
    for (const part of generated.parts) {
      if (parts.some(({ name }) => name === part.name)) {
        throw new Error(`component page "${slug}" documents the API part ${part.name} twice`);
      }
      parts.push(part);
    }
    for (const [name, reference] of functions.get(artifact.slug) ?? []) references.set(name, reference);
  }
  return { parts, functions: references };
}

/** Marks each repeated part with its owner, and an alias page with the page it repeats. */
function linkSharedParts(component: DocsComponent, shared: SharedParts): DocsComponent {
  const alias = shared.aliases.get(component.slug);
  if (alias !== undefined) return { ...component, alias, aliasParts: shared.names.get(component.slug) ?? [] };
  const owners = shared.links.get(component.slug);
  if (owners === undefined) return component;
  return {
    ...component,
    parts: component.parts.map((part) => {
      const sameAs = owners.get(part.name);
      return sameAs === undefined ? part : { ...part, sameAs };
    }),
  };
}

/** The import specifier of the chart family, whose pages the SideNav groups under Charts. */
const CHART_ENTRY = "@elmeragroup/fuse/chart";

/**
 * The TOC entries of a page's sections. Each depth-2 heading is an entry, in page order, and the
 * demos after a heading nest under it. Deeper headings stay out.
 */
function tocSections(sections: readonly PageSection[]): readonly TocItem[] {
  const items: { entry: TocItem; children: TocItem[] }[] = [];
  for (const section of sections) {
    const entry: TocItem =
      section.kind === "demo"
        ? { id: section.id, title: section.title, demo: true }
        : { id: section.id, title: section.title };
    if (section.depth === 2) {
      items.push({ entry, children: [] });
    } else if (section.kind === "demo") {
      // The page reader puts every demo under `## Examples`.
      items.at(-1)?.children.push(entry);
    }
  }
  return items.map(({ entry, children }) => (children.length === 0 ? entry : { ...entry, children }));
}

/** The client's outline of a component: its identity and its TOC skeleton. */
function toOutline(component: DocsComponent): ComponentOutline {
  return {
    slug: component.slug,
    title: component.title,
    markdownUrl: component.markdownUrl,
    sections: tocSections(component.sections),
    // A page that repeats another page whole renders one sentence and no part anchors.
    partNames: component.alias === undefined ? component.parts.map((part) => part.name) : [],
    hasTokens: component.tokens.length > 0,
    chart: component.apis[0].entry === CHART_ENTRY,
  };
}

/**
 * The component-page manifest: the one module the *server* imports about its component pages —
 * what a page's intro, `metadata` and Open Graph card say, and which tokens the Tokens-consumed
 * section shows. It is a manifest, not content: the prose comes from the authored `page.mdx`,
 * each demo's source is read from the demo file at render time, and the API reference reads the
 * committed `api.json`. So a page's *substance* has exactly one source, and this carries only the
 * metadata none of those files owns.
 */
function emitComponentPages(components: readonly DocsComponent[]): void {
  writeFile(
    path.join(generatedDir, "component-pages.ts"),
    `${BANNER}import type { ComponentPageEntry } from "../lib/docs-model";

/** Every component page the site serves, in route order. */
export const COMPONENT_PAGES: readonly ComponentPageEntry[] = ${JSON.stringify(components.map(toPageEntry), null, 2)};
`
  );
}

/**
 * The client's outline of every component page: what the SideNav lists, what the QuickNav outlines
 * and what the site palette searches and copies. Every surface ships it on first paint, the landing and
 * the studio included, so it leaves out the token lists, the ledes and the source links.
 */
function emitComponentOutlines(components: readonly DocsComponent[]): void {
  writeFile(
    path.join(generatedDir, "component-outlines.ts"),
    `${BANNER}import type { ComponentOutline } from "../lib/docs-model";

/** Every component page the site serves, in route order, as client code reads it. */
export const COMPONENT_OUTLINES: readonly ComponentOutline[] = ${JSON.stringify(components.map(toOutline), null, 2)};
`
  );
}

/**
 * Records which committed API artifacts the generation pass had to rewrite, each page's
 * `api.json` and every extra entry's `<entry>.api.json`.
 *
 * The artifacts are tracked, unlike everything under `src/generated`: the point is the
 * reviewable diff. That makes staleness possible, so the pass records which artifacts
 * it rewrote — a rewrite means the committed file did *not* match the library, and the
 * drift check turns that into a red test naming the regen command. Recording it is the
 * only way the check survives running after this pass: Turbo `test` depends on `build`,
 * and Turbo `build` / `type-check` depend on the `generate` task — that task is the
 * single regeneration. The package `build` script is `next build` and does not
 * regenerate.
 */
function emitApiDrift(artifacts: Iterable<GeneratedApiComponent>): void {
  const stale = [...artifacts].filter((artifact) => artifact.changed).map((artifact) => artifact.slug);
  writeFile(
    path.join(generatedDir, "api-drift.ts"),
    `${BANNER}/**
 * Artifact slugs (a page's, or an extra entry's such as \`command-virtual\`) whose committed
 * API artifact did not match the library when the last generation
 * pass ran, and were rewritten. Non-empty means the artifacts in the working tree were
 * stale — the drift check fails on it, naming \`${API_REGEN_COMMAND}\`.
 */
export const API_ARTIFACTS_REWRITTEN: readonly string[] = ${JSON.stringify(stale, null, 2)};
`
  );
}

/**
 * What `ApiReference` reads beside the committed `api.json`, per page. A repeated part renders one
 * line naming its owner, an alias page one sentence, a function part its signature reference, and
 * each extra entry its own committed artifact after the page's.
 */
function emitApiReferenceExtras(components: readonly DocsComponent[]): void {
  const sameAs = Object.fromEntries(
    components.flatMap((component) => {
      const parts = Object.fromEntries(
        component.parts.flatMap((part) => (part.sameAs === undefined ? [] : [[part.name, part.sameAs]]))
      );
      return Object.keys(parts).length === 0 && component.alias === undefined
        ? []
        : [[component.slug, { alias: component.alias ?? null, parts }]];
    })
  );
  const functions = Object.fromEntries(
    components.flatMap((component) => {
      const references = Object.fromEntries(
        component.parts.flatMap((part) => (part.function === undefined ? [] : [[part.name, part.function]]))
      );
      return Object.keys(references).length === 0 ? [] : [[component.slug, references]];
    })
  );
  const extraEntries = Object.fromEntries(
    components.flatMap(({ slug, apis: [, ...extras] }) => (extras.length === 0 ? [] : [[slug, extras]]))
  );
  writeFile(
    path.join(generatedDir, "api-reference-extras.ts"),
    `${BANNER}import type { ApiEntry, ApiFunction } from "../lib/docs-model";
import type { ApiPageSameAs } from "../lib/api-same-as";

/** Per shared-entry page, its alias owner and the owner of each part it repeats. */
export const API_SAME_AS: Readonly<Partial<Record<string, ApiPageSameAs>>> = ${JSON.stringify(sameAs, null, 2)};

/** Per page, the signature reference of each function part, keyed by part name. */
export const API_FUNCTIONS: Readonly<Partial<Record<string, Readonly<Record<string, ApiFunction>>>>> = ${JSON.stringify(functions, null, 2)};

/** Per page, the other entries whose committed artifacts its reference renders after its own. */
export const API_EXTRA_ENTRIES: Readonly<Partial<Record<string, readonly ApiEntry[]>>> = ${JSON.stringify(extraEntries, null, 2)};
`
  );
}

/**
 * The site path of every file served from `public/` that a page may link to: `llms.txt`, which
 * this run writes, and each file already there. Markdown is left out, because generation owns it
 * and only the twin of a document with sections may be linked.
 */
function publicSiteFiles(): ReadonlySet<string> {
  const sitePath = (file: string) => `/${path.relative(publicDir, file).split(path.sep).join("/")}`;
  const files = new Set([sitePath(llmsTxtFile)]);
  for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && !entry.name.endsWith(".md"))
      files.add(sitePath(path.join(entry.parentPath, entry.name)));
  }
  return files;
}

/** The markdown endpoint of each document that has sections, its sections joined. */
function emitMarkdownEndpoints(catalog: Catalog): void {
  for (const document of catalog.documents) {
    if (document.sections.length > 0) {
      writeFile(markdownEndpointFile(document.href), joinSections(document.sections));
    }
  }
}

/** Reads one demo a prose page renders, as the demo frame reads it, or `null` when it is missing. */
function readProseDemo({ route, file }: ProseDemoLocation): ProseDemo | null {
  const location = demoFile({ route, file });
  if (!existsSync(location.absolute)) return null;
  return {
    sourcePath: location.repoPath,
    source: normalizeDemoSource(readFileSync(location.absolute, "utf8")),
  };
}

/**
 * The sections of each authored page written as `page.mdx`, keyed by href: the manifest's pages and
 * every guidance page. A page that breaks the prose page shape adds its problem and has no sections.
 * `mdxSources` holds the text the read phase read for each MDX file, by absolute path.
 */
function proseDocuments(
  problems: ProblemLog,
  pageData: CatalogPageData,
  guidance: readonly GuidancePage[],
  componentTitles: ReadonlyMap<string, string>,
  mdxSources: ReadonlyMap<string, string>
): ReadonlyMap<string, readonly CatalogSection[]> {
  const dataElements = new Map([...PAGE_DATA_MARKDOWN, ...catalogPageDataMarkdown(pageData)]);
  const sectionElements = new Map([...PAGE_DATA_SECTIONS, ...catalogSectionElements(pageData)]);
  const pages = [
    ...STATIC_PAGES.flatMap((page) => {
      const file = proseRouteFile(page.href);
      const source = mdxSources.get(file);
      return source === undefined ? [] : [{ page, file, source, sectionElements, leadLine: null }];
    }),
    ...guidance.map(({ href, route, frontmatter, file, source }) => ({
      page: { href, label: frontmatter.title, description: frontmatter.description },
      file,
      source,
      // A Guidelines page links its component's Code twin from its lead, as its view strip does.
      leadLine:
        route.kind === "guidelines"
          ? viewLinkLine({
              view: "Code",
              title: componentTitles.get(route.component) ?? route.component,
              markdownUrl: `${componentHref(route.component)}.md`,
            })
          : null,
      // Only a pattern names the components it uses, so only a pattern page may render the list.
      sectionElements:
        route.kind === "pattern"
          ? new Map([
              ...sectionElements,
              ["ComponentsUsed", () => componentsUsedPrint(frontmatter.covers, componentTitles)],
            ])
          : sectionElements,
    })),
  ];
  const documents = new Map<string, readonly CatalogSection[]>();
  for (const { page, file, source, sectionElements: elements, leadLine } of pages) {
    const sections = proseSections({
      source,
      page,
      label: repoRelative(file),
      leadLine,
      readDemo: readProseDemo,
      dataElements,
      sectionElements: elements,
    });
    if (Result.isFailure(sections)) problems.add(sections.failure.message);
    else documents.set(page.href, sections.success);
  }
  return documents;
}

/**
 * The guidance outline: each Guidelines and pattern page's route, frontmatter and TOC, which the
 * nav, the TOC column, the view strip, the metadata and the Open Graph cards read, and the Patterns
 * index's TOC. Client code imports it, so it holds no prose.
 */
function emitGuidanceOutlines(outlines: readonly GuidanceOutline[], patternsIndex: readonly TocItem[]): void {
  writeFile(
    path.join(generatedDir, "guidance-outlines.ts"),
    `${BANNER}import type { TocItem } from "../lib/docs-model";
import type { GuidanceOutline } from "../lib/guidance";

/** Every guidance page the site serves: the Guidelines pages, then the patterns, each in route order. */
export const GUIDANCE_OUTLINES: readonly GuidanceOutline[] = ${JSON.stringify(outlines, null, 2)};

/** The Patterns index's second-level sections, in page order, for its On this page column. */
export const PATTERNS_INDEX_TOC: readonly TocItem[] = ${JSON.stringify(patternsIndex, null, 2)};
`
  );
}

/** The docs catalog, already encoded as JSON through the schema's own codec. */
function emitCatalog(json: string): void {
  writeFile(catalogFile, json);
}

/** The theme tokens the Tokens page lists, read from the library's own `@theme` block. */
function emitTokenReference(data: CatalogPageData): void {
  writeFile(
    path.join(generatedDir, "token-reference.ts"),
    `${BANNER}${renderTokenReference(data.colorTokens, data.otherRoles)}`
  );
}

/** The static `GET /api/themes` catalog. */
function emitThemeCatalog(catalog: ThemeCatalog): void {
  writeFile(path.join(generatedDir, "theme-catalog.ts"), `${BANNER}${renderThemeCatalog(catalog)}`);
}

/** Per-mode DTCG documents for native Figma import, inlined in one module. */
function emitFigmaThemeCatalog(catalog: ResolvedThemeCatalog): void {
  writeFile(
    path.join(generatedDir, "theme-catalog-figma.ts"),
    `${BANNER}${renderFigmaThemeCatalog(catalog)}`
  );
}

/** The library facts the landing page states that have no runtime export. */
function emitLandingFacts(catalog: ResolvedThemeCatalog, components: readonly DocsComponent[]): void {
  writeFile(
    path.join(generatedDir, "landing-facts.ts"),
    `${BANNER}${renderLandingFacts(catalog, components)}`
  );
}

/** The density roles, metrics and parts the tokens handbook page renders. */
function emitDensityCatalog(roles: CatalogPageData["density"]): void {
  writeFile(path.join(generatedDir, "density-catalog.ts"), `${BANNER}${renderDensityCatalog(roles)}`);
}

/** The app shell block's routes, which its page's route table renders. */
function emitAppShellRoutes(routes: CatalogPageData["appShellRoutes"]): void {
  writeFile(
    path.join(generatedDir, "app-shell-routes.ts"),
    `${BANNER}import type { BlockRoute } from "../app/(docs)/blocks/app-shell/block-files";

/** Each route of the app shell block, as \`scripts/lib/block-routes.ts\` reads it. */
export const APP_SHELL_ROUTES: readonly BlockRoute[] = ${JSON.stringify(routes, null, 2)};
`
  );
}

/** The colors the Open Graph card paints, as hex. */
function emitOgCardColors(catalog: ResolvedThemeCatalog): void {
  writeFile(path.join(generatedDir, "og-card-colors.ts"), `${BANNER}${renderOgCardColors(catalog)}`);
}

/** Every legal theme's palettes, roles and graded contrast pairs, which the palettes handbook page shows. */
function emitPaletteCatalog(palettes: CatalogPageData["palettes"]): void {
  writeFile(path.join(generatedDir, "palette-catalog.ts"), `${BANNER}${renderPaletteCatalog(palettes)}`);
}

/** The theme studio's modules: its theme seeds, slot-to-tokens index and density metric order. */
async function emitStudio(
  catalog: ResolvedThemeCatalog,
  inspections: readonly ComponentInspection[],
  components: readonly DocsComponent[]
): Promise<void> {
  const tokens = new Map(components.map((component) => [component.slug, component.tokens]));
  const files = await studioGeneratedFiles({
    catalog,
    components: inspections.map(({ slug, paths }) => ({
      slug,
      dir: paths.componentDir,
      tokens: tokens.get(slug) ?? [],
    })),
  });
  for (const { file, source } of files) {
    writeFile(path.join(generatedDir, file), `${BANNER}${source}`);
  }
}

/**
 * The parts Fuse recognises by element identity, which the Live code loader leaves unwrapped. JSON,
 * so the loader reads it without compiling anything.
 */
function emitLiveCodeIdentityParts(parts: readonly string[]): void {
  writeFile(path.join(generatedDir, LIVE_CODE_IDENTITY_PARTS), `${JSON.stringify(parts, null, 2)}\n`);
}

/**
 * The MDX prop checks: a typed copy of each MDX page's elements, and the entry module that imports
 * them, which the docs `type-check` reads to check the props each page passes. Pruning removes the
 * check of a deleted page.
 */
function emitMdxTypeChecks({ entry, checks }: MdxTypeChecks): void {
  const src = path.join(docsRoot, "src");
  for (const generated of [...checks, entry]) {
    writeFile(path.join(src, generated.file), generated.source);
  }
}

/** The ⌘K palette index. */
function emitSearchIndex(entries: readonly SearchEntry[]): void {
  writeFile(path.join(generatedDir, "search-index.ts"), `${BANNER}${renderSearchIndex(entries)}`);
}

/** The site-root AI index. */
function emitLlmsTxt(index: string): void {
  writeFile(llmsTxtFile, index);
}

/**
 * Accepted extractor warnings are still worth a line per component: each names a type the
 * table shows as `any`. The package reports one warning per resolution, so the same site
 * repeats; the count here is of distinct sites.
 */
function reportDiagnostics(diagnostics: readonly ApiArtifactDiagnostic[]): void {
  const sites = new Map<string, Set<string>>();
  for (const { component, warning } of diagnostics) {
    const key = `${component}: ${warning.code}`;
    const site =
      warning.code === "undocumented-dependency-prop"
        ? `${warning.part}.${warning.prop}`
        : `${repoRelative(warning.filePath)}:${String(warning.line)}`;
    sites.set(key, (sites.get(key) ?? new Set<string>()).add(site));
  }
  for (const [key, where] of sites) {
    process.stderr.write(`docs: ${key} at ${[...where].join(", ")}\n`);
  }
}

/**
 * Reads every component page. Reading one stops at its first shape problem by throwing, so that
 * problem joins the ones already logged and the run fails with all of them, not with the throw alone.
 */
function inspectComponentsOrReport(problems: ProblemLog): ReturnType<typeof componentInspections> {
  try {
    return componentInspections();
  } catch (error) {
    const thrown =
      error instanceof DocsGenerationError
        ? error.problems
        : [error instanceof Error ? error.message : String(error)];
    for (const problem of thrown) problems.add(problem);
    problems.throwIfFailed();
    throw error;
  }
}

async function main(): Promise<void> {
  // Every input check runs before anything is written, so a failing run leaves the
  // committed api.json files and the generated site exactly as it found them. Global
  // inputs (workspace CSS exports, nav destinations), demo inventory and
  // `"use client"` validation all belong to `docs-inspection`, the one owner of the docs
  // input checks.
  const problems = new ProblemLog();
  const fuseCss = path.join(coreSrc, "styles/fuse.css");
  const colors = readColorTokenMapFromFile(fuseCss);
  const utilities = readUtilityTokenMapFromFiles(fuseCss, tailwindThemeCss());
  const inspections = inspectComponentsOrReport(problems);
  const slugs = inspections.map(({ slug }) => slug);
  // The read phase: the route inventory, the guidance pages it holds and every MDX file, each
  // file read once, before any file is written. A guidance page that breaks a rule, or a folder or
  // file that cannot be read, fails the run with the committed api.json files untouched.
  const scanned = Effect.runSync(
    Effect.result(
      Effect.gen(function* () {
        const inventory = yield* routeInventory();
        const guidance = yield* discoverGuidancePages(new Set(slugs), inventory);
        const mdxFiles = yield* readMdxFiles(
          path.join(docsRoot, "src"),
          new Map(guidance.pages.map(({ file, source }) => [file, source]))
        );
        return { routes: publishedRoutes(inventory), guidance, mdxFiles };
      })
    )
  );
  if (Result.isFailure(scanned)) {
    // The later checks compare against the routes and files the scan reads, so without them they
    // would only restate this one problem.
    problems.add(scanned.failure.message);
    problems.throwIfFailed();
  }
  const { routes, guidance, mdxFiles } = Result.getOrThrow(scanned);
  for (const problem of guidance.problems) problems.add(problem);
  inspectGlobalDocs(problems, mdxFiles);
  // Every published route needs a catalog document, and the catalog lists the manifests' pages,
  // the component pages and the guidance pages, so the two are held to each other here, before the
  // API extraction runs. The built catalog is checked again below.
  for (const problem of publicationProblems(
    routes,
    searchIndexHrefs(
      slugs,
      guidance.pages.map((page) => guidanceOutline(page, []))
    )
  )) {
    problems.add(problem);
  }
  // Every authored page's prose, guidance pages included, is read here too, before any file is
  // written, so a page that breaks the prose shape also leaves the committed files untouched. The
  // tokens and palettes pages render the page data from `src/generated/`, and their markdown
  // endpoints print the same values, so each is built once and handed to both.
  const catalog = resolveThemeCatalog();
  const appShellRoutes = readBlockRoutes(APP_SHELL_ROUTE_SOURCES);
  if (Result.isFailure(appShellRoutes)) problems.add(appShellRoutes.failure.message);
  const density = buildDensityCatalog(catalog);
  const themeCatalog = buildThemeCatalog(catalog);
  const typeScale = (() => {
    try {
      return typeScaleRows(themeCatalog.themes, density);
    } catch (error) {
      problems.add(error instanceof Error ? error.message : String(error));
      return [];
    }
  })();
  const pageData: CatalogPageData = {
    colorTokens: buildTokenReference(colors, catalog),
    otherRoles: buildOtherRoleReference(catalog),
    density,
    typeScale,
    palettes: buildPaletteCatalog(catalog),
    appShellRoutes: Result.getOrElse(appShellRoutes, () => []),
    patterns: patternsInOrder(guidance.pages.map((page) => guidanceOutline(page, []))),
  };
  const prose = proseDocuments(
    problems,
    pageData,
    guidance.pages,
    new Map(inspections.map(({ slug, paths }) => [slug, paths.title])),
    new Map(mdxFiles.map(({ file, source }) => [path.join(docsRoot, "src", file), source]))
  );
  const guidanceOutlines = guidance.pages.map((page) => guidanceOutline(page, prose.get(page.href) ?? []));
  const demosByInspection = inspections.map(
    (inspection) => [inspection, inspectComponentDemos(inspection, problems)] as const
  );
  // Token collection reads each component folder, so a folder the inspection found missing fails
  // the run with that problem, not with the read's error.
  problems.throwIfFailed();
  // The MDX prop checks, built from the text the read phase read, now that the MDX check has
  // passed and before the API extraction writes anything.
  const mdxChecks = mdxTypeChecks(mdxFiles, registeredMdxComponents());
  const inspected: {
    inspection: ComponentInspection;
    demos: readonly DocsDemo[];
    tokens: DocsComponent["tokens"];
  }[] = [];
  for (const [inspection, demos] of demosByInspection) {
    const recipe = await collectRecipeTokenSources({
      componentDir: inspection.paths.componentDir,
      roots: librarySources,
      load: loadModule,
    });
    inspected.push({ inspection, demos, tokens: extractTokens({ ...recipe, colors, utilities }) });
  }

  const { shared, inventory, functions, identityParts, propDocs } = readLibrary(inspections);
  emitLiveCodeIdentityParts(identityParts);
  // Extraction writes the committed api.json files itself, only where the bytes change,
  // and throws a DocsGenerationError on any extraction problem.
  const generated = await generateDocsApiArtifacts(inventory, propDocs, writeFile);
  reportDiagnostics(generated.diagnostics);
  for (const warning of functions.warnings) {
    process.stderr.write(`docs: ${warning}\n`);
  }
  const components = inspected.map(({ inspection, demos, tokens }) => {
    // An alias page is in no inventory row, so it gets no parts; every other page's own artifact is.
    const api = pageApi(inspection.slug, inventory, generated.artifacts, functions.pages);
    const component = buildComponent(inspection, demos, api.parts, api.functions, tokens);
    return linkSharedParts(component, shared);
  });
  // A component with a Guidelines page links its twin from the lead of its own.
  const guidelinesLinks: ReadonlyMap<string, ViewLink> = new Map(
    guidanceOutlines.flatMap((page): (readonly [string, ViewLink])[] =>
      page.kind === "guidelines"
        ? [[page.component, { view: "Guidelines", title: page.title, markdownUrl: page.markdownUrl }]]
        : []
    )
  );
  // The markdown endpoints, the search index, `llms.txt` and the catalog all come from the
  // checked catalog, so it is checked and encoded before any of them is written.
  const entries = buildSearchIndex(components, guidanceOutlines);
  const home = homeSections(navGroups(components.map(toOutline), guidanceOutlines));
  const studio = await studioTwinSections();
  const docsCatalog = buildCatalog({
    entries,
    sections: new Map([
      ...components.map(
        (component) =>
          [
            componentHref(component.slug),
            componentSections(component, guidelinesLinks.get(component.slug) ?? null),
          ] as const
      ),
      ...prose,
      ...studio,
      [HOME_PAGE.href, home],
    ]),
    reexports: new Map(
      components.map(
        (component) => [componentHref(component.slug), componentReexports(component, components)] as const
      )
    ),
    guidance: new Set(guidanceOutlines.map(({ href }) => href)),
    index: renderLlmsTxt(
      components,
      guidanceOutlines,
      new Set([...prose.keys(), ...studio.keys(), HOME_PAGE.href])
    ),
  });
  for (const problem of catalogProblems(
    docsCatalog,
    routes,
    publicSiteFiles(),
    new Map(
      components.map((component) => [componentHref(component.slug), componentPropAnchors(component)] as const)
    )
  )) {
    problems.add(problem);
  }
  problems.throwIfFailed();
  const encoded = Schema.encodeResult(Schema.fromJsonString(Catalog))(docsCatalog);
  if (Result.isFailure(encoded)) {
    throw new DocsGenerationError([`the docs catalog does not encode: ${encoded.failure.message}`]);
  }

  // The checks above wrote none of the manifests, so only a failure from here on can leave one
  // half-written for the bundler to pick up.
  try {
    emitComponentPages(components);
    emitComponentOutlines(components);
    emitGuidanceOutlines(guidanceOutlines, tocOf(prose.get(PATTERNS_HREF) ?? []));
    emitApiDrift(generated.artifacts.values());
    emitApiReferenceExtras(components);
    emitTokenReference(pageData);
    emitThemeCatalog(themeCatalog);
    emitFigmaThemeCatalog(catalog);
    emitLandingFacts(catalog, components);
    emitOgCardColors(catalog);
    emitDensityCatalog(pageData.density);
    emitAppShellRoutes(pageData.appShellRoutes);
    emitPaletteCatalog(pageData.palettes);
    await emitStudio(catalog, inspections, components);
    emitMarkdownEndpoints(docsCatalog);
    emitSearchIndex(entries);
    emitMdxTypeChecks(mdxChecks);
    emitLlmsTxt(docsCatalog.index);
    emitCatalog(encoded.success);
    pruneStale(generatedDir);
    pruneUnwrittenMarkdown(publicDir, markdownTwinFiles(docsCatalog));
  } catch (error) {
    rmSync(path.join(generatedDir, "component-pages.ts"), { force: true });
    rmSync(path.join(generatedDir, "component-outlines.ts"), { force: true });
    rmSync(path.join(generatedDir, "guidance-outlines.ts"), { force: true });
    rmSync(path.join(generatedDir, "api-reference-extras.ts"), { force: true });
    throw error;
  }
  process.stdout.write(
    `docs: generated ${String(components.length)} component pages, ${String(
      components.reduce((total, component) => total + component.demos.length, 0)
    )} demos, ${String(
      components.reduce((total, component) => total + component.parts.length, 0)
    )} API tables\n`
  );
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
