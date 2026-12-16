/**
 * The ⌘K palette index.
 *
 * Built at docs build from the same inventories the SideNav renders and `llms.txt`
 * publishes: the authored page manifest, the studio page manifest, and the component and guidance
 * pages the generation pass globbed off the route group. Nothing is hand-listed, so the palette cannot
 * drift from the site — a route that disappears disappears from search, and a component page is
 * searchable (with its import specifier, API part names and demo titles as match text) as soon
 * as its `page.mdx` lands.
 */

import type { DocsComponent, SearchEntry, SearchGroup } from "../../src/lib/docs-model.ts";
import type { GuidanceOutline, GuidelinesOutline, PatternOutline } from "../../src/lib/guidance.ts";
import { patternsInOrder } from "../../src/lib/guidance.ts";
import type { StaticNavGroup, StaticPage } from "../../src/lib/pages.ts";
import { componentHref, HOME_PAGE, staticPagesIn } from "../../src/lib/pages.ts";
import { STUDIO_PAGES } from "../../src/studio/registration.ts";
import type { StudioPage } from "../../src/studio/registration.ts";

/** The palette shows the SideNav group label, not the manifest's lower-case key. */
const GROUP_LABELS = {
  overview: "Overview",
  foundations: "Foundations",
  handbook: "Handbook",
  patterns: "Patterns",
  blocks: "Blocks",
} satisfies Record<StaticNavGroup, SearchGroup>;

function pageEntry(
  page: Pick<StaticPage, "href" | "label" | "description">,
  group: SearchGroup
): SearchEntry {
  return {
    href: page.href,
    title: page.label,
    group,
    description: page.description,
    keywords: [page.href],
  };
}

function studioEntry(page: StudioPage): SearchEntry {
  return {
    href: page.href,
    title: page.title,
    group: "Studio",
    description: page.description,
    keywords: [page.href, "playground", "editor", "canvas"],
  };
}

function componentEntry(component: DocsComponent): SearchEntry {
  const keywords = [
    component.slug,
    ...component.apis.map(({ entry }) => entry),
    ...component.parts.map((part) => part.name),
    ...(component.aliasParts ?? []),
    ...component.demos.map((demo) => demo.title),
  ];
  return {
    href: componentHref(component.slug),
    title: component.title,
    group: "Components",
    description: component.lede,
    keywords: [...new Set(keywords)],
  };
}

/** A component's Guidelines page, found by its component and by what it holds: design guidance. */
function guidelinesEntry(page: GuidelinesOutline): SearchEntry {
  return {
    href: page.href,
    title: page.title,
    group: "Components",
    description: page.description,
    keywords: [page.href, page.component, "guidelines"],
  };
}

/** A pattern page, also found by the components it uses. */
function patternEntry(page: PatternOutline): SearchEntry {
  return {
    href: page.href,
    title: page.title,
    group: GROUP_LABELS.patterns,
    description: page.description,
    keywords: [page.href, ...page.covers],
  };
}

/** A block page, also found by what it is: an example app to copy. */
function blockEntry(page: StaticPage): SearchEntry {
  const entry = pageEntry(page, GROUP_LABELS.blocks);
  return { ...entry, keywords: [...entry.keywords, "block", "example", "template"] };
}

/**
 * Every searchable destination, in SideNav order, with each component's Guidelines page after it.
 * The docs catalog lists the same pages.
 *
 * @param components - Every component page, in route order.
 * @param guidance - Every guidance page's outline.
 * @returns The palette's entries.
 */
export function buildSearchIndex(
  components: readonly DocsComponent[],
  guidance: readonly GuidanceOutline[]
): readonly SearchEntry[] {
  return destinations(components, guidance, componentEntry);
}

/**
 * The href of every page {@link buildSearchIndex} lists, in its order, from the component slugs
 * alone. Generation checks them against the published routes before the API extraction runs.
 *
 * @param slugs - The slug of every component page, in route order.
 * @param guidance - Every guidance page's outline.
 * @returns The hrefs the docs catalog will hold.
 */
export function searchIndexHrefs(
  slugs: readonly string[],
  guidance: readonly GuidanceOutline[]
): readonly string[] {
  const entries = destinations(
    slugs.map((slug) => ({ slug })),
    guidance,
    ({ slug }) => ({
      href: componentHref(slug),
      title: slug,
      group: "Components",
      description: "",
      keywords: [],
    })
  );
  return entries.map(({ href }) => href);
}

/** The search index's entries, with each component page's entry built by `componentEntryOf`. */
function destinations<Component extends { readonly slug: string }>(
  components: readonly Component[],
  guidance: readonly GuidanceOutline[],
  componentEntryOf: (component: Component) => SearchEntry
): readonly SearchEntry[] {
  const guidelines = new Map(
    guidance.flatMap((page) => (page.kind === "guidelines" ? [[page.component, page] as const] : []))
  );
  return [
    pageEntry(HOME_PAGE, GROUP_LABELS.overview),
    ...staticPagesIn("overview").map((page) => pageEntry(page, GROUP_LABELS.overview)),
    ...staticPagesIn("foundations").map((page) => pageEntry(page, GROUP_LABELS.foundations)),
    ...staticPagesIn("handbook").map((page) => pageEntry(page, GROUP_LABELS.handbook)),
    ...staticPagesIn("patterns").map((page) => pageEntry(page, GROUP_LABELS.patterns)),
    ...patternsInOrder(guidance).map(patternEntry),
    ...STUDIO_PAGES.map(studioEntry),
    ...components.flatMap((component) => {
      const page = guidelines.get(component.slug);
      return page === undefined
        ? [componentEntryOf(component)]
        : [componentEntryOf(component), guidelinesEntry(page)];
    }),
    ...staticPagesIn("blocks").map(blockEntry),
  ];
}

/** Renders the generated module the palette imports, from {@link buildSearchIndex}'s entries. */
export function renderSearchIndex(entries: readonly SearchEntry[]): string {
  return `import type { SearchEntry } from "../lib/docs-model";

/** Every destination the ⌘K palette can navigate to. */
export const SEARCH_ENTRIES: readonly SearchEntry[] = ${JSON.stringify(entries, null, 2)};
`;
}
