/**
 * The ⌘K palette index.
 *
 * Built at docs build from the same inventories the SideNav renders and `llms.txt`
 * publishes: the authored page manifest, the studio page manifest and the component pages the
 * generation pass globbed off the route group. Nothing is hand-listed, so the palette cannot
 * drift from the site — a route that disappears disappears from search, and a component page is
 * searchable (with its import specifier, API part names and demo titles as match text) as soon
 * as its `page.mdx` lands.
 */

import type { DocsComponent, SearchEntry, SearchGroup } from "../../src/lib/docs-model.ts";
import type { StaticNavGroup, StaticPage } from "../../src/lib/pages.ts";
import { HOME_PAGE, staticPagesIn } from "../../src/lib/pages.ts";
import { USAGE_PAGES, usageHref } from "../../src/lib/usage-pages.ts";
import type { UsagePage } from "../../src/lib/usage-pages.ts";
import { STUDIO_PAGES } from "../../src/studio/registration.ts";
import type { StudioPage } from "../../src/studio/registration.ts";

/** The palette shows the SideNav group label, not the manifest's lower-case key. */
const GROUP_LABELS = {
  overview: "Overview",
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
    href: `/components/${component.slug}`,
    title: component.title,
    group: "Components",
    description: component.lede,
    keywords: [...new Set(keywords)],
  };
}

/** A component's Usage tab, found by its component and by what it holds: design guidance. */
function usageEntry(page: UsagePage, components: readonly DocsComponent[]): SearchEntry {
  const component = components.find((candidate) => candidate.slug === page.slug);
  if (component === undefined) {
    throw new Error(`Usage page "${page.slug}" has no component page`);
  }
  return {
    href: usageHref(page.slug),
    title: `${component.title} usage`,
    group: "Components",
    description: page.description,
    keywords: [usageHref(page.slug), page.slug, "usage", "guidelines", "design"],
  };
}

/** A block page, also found by what it is: an example app to copy. */
function blockEntry(page: StaticPage): SearchEntry {
  const entry = pageEntry(page, GROUP_LABELS.blocks);
  return { ...entry, keywords: [...entry.keywords, "block", "example", "template"] };
}

/** Every searchable destination, in SideNav order. The docs catalog lists the same pages. */
export function buildSearchIndex(components: readonly DocsComponent[]): readonly SearchEntry[] {
  return [
    pageEntry(HOME_PAGE, GROUP_LABELS.overview),
    ...staticPagesIn("overview").map((page) => pageEntry(page, GROUP_LABELS.overview)),
    ...staticPagesIn("handbook").map((page) => pageEntry(page, GROUP_LABELS.handbook)),
    ...staticPagesIn("patterns").map((page) => pageEntry(page, GROUP_LABELS.patterns)),
    ...STUDIO_PAGES.map(studioEntry),
    ...components.flatMap((component) => {
      const usage = USAGE_PAGES.find((page) => page.slug === component.slug);
      return usage === undefined
        ? [componentEntry(component)]
        : [componentEntry(component), usageEntry(usage, components)];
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
