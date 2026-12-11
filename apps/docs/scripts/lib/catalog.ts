/**
 * The docs catalog the generation pass writes to `src/generated/catalog.json`: one document per
 * page the ⌘K search index lists, each with the sections its markdown endpoint joins and whether it
 * is reference or guidance, and the `llms.txt` text as the index.
 */

import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";

import type { Catalog, CatalogDocument, CatalogReexport, CatalogSection } from "@elmeragroup/docs-catalog";
import { PUBLIC_DOCS_ORIGIN, parseSiteHref } from "@elmeragroup/docs-catalog/href";

import { API_SECTION_ID, apiPartAnchor } from "../../src/lib/anchors.ts";
import type { DocsComponent, SearchEntry } from "../../src/lib/docs-model.ts";
import { componentHref } from "../../src/lib/pages.ts";
import { MARKDOWN_GRAMMAR } from "./markdown-grammar.ts";

/**
 * The most characters one section may hold. A reader of the catalog can then always return one
 * whole section, whatever page it sits on.
 */
export const SECTION_CHARACTER_LIMIT = 50_000;

/** What the catalog is built from. */
type CatalogInput = {
  /** Every page the search index lists, in its order. */
  readonly entries: readonly SearchEntry[];
  /** The sections of each page that has markdown, keyed by the page's href. */
  readonly sections: ReadonlyMap<string, readonly CatalogSection[]>;
  /** The re-exported parts of each page that has them, keyed by the page's href. */
  readonly reexports: ReadonlyMap<string, readonly CatalogReexport[]>;
  /** The href of every guidance page. Every other page is reference. */
  readonly guidance: ReadonlySet<string>;
  /** The `llms.txt` text. */
  readonly index: string;
};

/**
 * Builds the catalog from the search index, so it lists the pages ⌘K lists with the same titles,
 * groups, descriptions and keywords.
 *
 * @param input - The search entries, the sections of each page that has them, the guidance pages
 *   and the index.
 * @returns The catalog. {@link catalogProblems} says whether it may be written.
 */
export function buildCatalog({ entries, sections, reexports, guidance, index }: CatalogInput): Catalog {
  return {
    documents: entries.map(({ href, title, group, description, keywords }) => ({
      href,
      title,
      group,
      kind: guidance.has(href) ? "guidance" : "reference",
      description,
      keywords,
      sections: sections.get(href) ?? [],
      reexports: reexports.get(href) ?? [],
    })),
    index,
  };
}

/**
 * The parts an alias page lists under its own name, each with the section of the owner page that
 * documents it, so `AreaChart.Marker` names Chart's `Chart.Marker` section. The generation pass
 * has resolved both pages' parts to their declarations, so an alias part is the owner's part with
 * the same member. When that part repeats an earlier page's, the earlier page documents it. A
 * part the owner does not have is left out, and the others still resolve.
 *
 * @param component - The page, whose re-exports are empty unless it is an alias page.
 * @param components - Every component page, which holds the owner.
 * @returns The page's re-exports in the order of its part names.
 */
export function componentReexports(
  component: DocsComponent,
  components: readonly DocsComponent[]
): readonly CatalogReexport[] {
  const { alias } = component;
  if (alias === undefined) return [];
  const owner = components.find((candidate) => candidate.slug === alias.slug);
  return (component.aliasParts ?? []).flatMap((name) => {
    const member = name.slice(name.indexOf(".") + 1);
    const part = owner?.parts.find((candidate) => candidate.name === `${alias.owner}.${member}`);
    if (part === undefined) return [];
    const { slug, name: documented } = part.sameAs ?? { slug: alias.slug, name: part.name };
    return [{ name, href: componentHref(slug), section: apiPartAnchor(documented) }];
  });
}

/**
 * The origin a document's href is resolved against. A link on it, or on the public docs origin,
 * is checked, so a link copied from a browser is checked as a site-relative one is.
 */
const SITE = new URL("https://docs.invalid");

/** The origins whose links name a docs page. */
const SITE_ORIGINS: ReadonlySet<string> = new Set([SITE.origin, PUBLIC_DOCS_ORIGIN]);

/**
 * One link in a section: its destination, and the prop its text names when the text is one inline
 * code span holding a prop name, such as `` [`isPending`](/components/button#api-button) `` or
 * `` [`filter="numeric"`](…) ``, else `null`. A reference definition has no text.
 */
type Link = { readonly destination: string; readonly prop: string | null };

/** A prop name, as an inline code span gives it: a lower camel case name, with any `=value` after. */
const PROP_TEXT = /^([a-z][A-Za-z0-9]*)(?:=.*)?$/su;

/** A bare lower camel case span in guidance must identify its API part. */
type Reference = Link | { readonly destination: null; readonly prop: string };

function links(node: Nodes): readonly Reference[] {
  if (node.type === "inlineCode") {
    const prop = PROP_TEXT.exec(node.value)?.[1];
    return prop === undefined ? [] : [{ destination: null, prop }];
  }
  if (node.type === "definition") return [{ destination: node.url, prop: null }];
  if (node.type === "link") {
    const [only, ...rest] = node.children;
    const text = only?.type === "inlineCode" && rest.length === 0 ? only.value : "";
    const prop = PROP_TEXT.exec(text)?.[1] ?? null;
    return [{ destination: node.url, prop }, ...(prop === null ? node.children.flatMap(links) : [])];
  }
  return "children" in node ? node.children.flatMap(links) : [];
}

/**
 * What a link is checked against: every document by href, the site path of every file served
 * from `public/` that is not a document's twin, such as `/llms.txt`, and the prop row ids each
 * page's API reference renders, by href.
 */
type LinkTargets = {
  readonly documents: ReadonlyMap<string, CatalogDocument>;
  readonly siteFiles: ReadonlySet<string>;
  readonly propAnchors: ReadonlyMap<string, ReadonlySet<string>>;
};

/**
 * Why one link points at nothing, or `null` when it resolves. The destination resolves against
 * the document's own URL through the parse `read_doc` uses (`@elmeragroup/docs-catalog/href`), so
 * a relative link and an absolute link on the public docs origin count, and a link to another
 * origin is not checked. A link resolves when its path names a site file, or names a document and
 * its fragment, if any, names a section of it or a prop row its API reference renders. A guidance
 * page may not link a prop row, because `read_doc` resolves sections only, so it links the API
 * part's section with the prop as the link text, and that part must render a row for the prop. A
 * document with no sections has no ids to check a fragment against, so any fragment on it
 * resolves. A `.md` path names the markdown endpoint, which only a document with sections has.
 */
function brokenLink(
  { destination, prop }: Link,
  { href: from, kind }: CatalogDocument,
  { documents, siteFiles, propAnchors }: LinkTargets
): string | null {
  const site = parseSiteHref(destination, new URL(from, SITE), SITE_ORIGINS);
  if (
    kind === "guidance" &&
    prop !== null &&
    (site._tag === "Invalid" || !site.fragment.startsWith("api-") || site.fragment === API_SECTION_ID)
  ) {
    return `${destination}, which must name the API part for ${prop}`;
  }
  if (site._tag === "Invalid") return site.reason === "malformed" ? `${destination}, which is no URL` : null;
  const { path: href, markdown, fragment } = site;
  if (siteFiles.has(markdown ? `${href}.md` : href)) return null;
  const document = documents.get(href);
  if (document === undefined) return `${destination}, which is no document`;
  if (markdown && document.sections.length === 0) {
    return `${destination}, which is no markdown endpoint: ${href} has no sections`;
  }
  const rows = propAnchors.get(href);
  const section = document.sections.some(({ id }) => id === fragment);
  const propRow = rows?.has(fragment) ?? false;
  if (section && kind === "guidance" && prop !== null && !rows?.has(`${fragment}-${prop}`)) {
    return `${destination}, whose text names the prop ${prop}, which ${fragment} renders no row for`;
  }
  if (fragment === "" || document.sections.length === 0 || section) return null;
  if (propRow && kind === "guidance") {
    return `${destination}, a prop row that read_doc cannot resolve; link its API part section and name the prop`;
  }
  return propRow ? null : `${destination}, which names no section of ${href}`;
}

/** The problems of one document's sections: repeated ids, oversized sections and broken links. */
function sectionProblems(document: CatalogDocument, targets: LinkTargets): readonly string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const section of document.sections) {
    const at = `${document.href}#${section.id}`;
    if (seen.has(section.id)) problems.push(`${document.href} repeats the section id "${section.id}"`);
    seen.add(section.id);
    if (section.markdown.length > SECTION_CHARACTER_LIMIT) {
      problems.push(
        `${at} holds ${String(section.markdown.length)} characters, over the ${String(SECTION_CHARACTER_LIMIT)} a section may hold`
      );
    }
    for (const link of links(fromMarkdown(section.markdown, MARKDOWN_GRAMMAR))) {
      if (link.destination === null) {
        if (document.kind === "guidance") problems.push(`${at} must link ${link.prop} to its API part`);
        continue;
      }
      const broken = brokenLink(link, document, targets);
      if (broken !== null) problems.push(`${at} links to ${broken}`);
    }
  }
  return problems;
}

/**
 * Every published route that the catalog does not list, and every catalog href that no route
 * publishes. Generation runs it on the route inventory and the hrefs the catalog will hold
 * (`searchIndexHrefs`) before the API extraction writes anything, and again inside
 * {@link catalogProblems} on the built catalog.
 *
 * @param routes - The href of every route the docs site publishes as a page (`routes.ts`).
 * @param hrefs - The href of every catalog document.
 * @returns One line per problem, empty when the two lists hold the same hrefs.
 */
export function publicationProblems(routes: readonly string[], hrefs: readonly string[]): readonly string[] {
  const listed = new Set(hrefs);
  const published = new Set(routes);
  return [
    ...[...published]
      .filter((href) => !listed.has(href))
      .map((href) => `the route ${href} is published, but no catalog document lists it`),
    ...[...listed]
      .filter((href) => !published.has(href))
      .map((href) => `the catalog lists ${href}, but no route publishes it`),
  ];
}

/**
 * Every reason the catalog may not be written: a published route that is no document, a document
 * that is no published route, a document with no sections, two documents
 * with one href, a document that repeats a section id, a section over
 * {@link SECTION_CHARACTER_LIMIT} characters, and a link to the site that points at neither a
 * site file nor a document, at neither a section nor a rendered prop row of a document that
 * has sections, or at the `.md` endpoint of a document without sections, a re-export whose
 * section is in no document, and one name, case aside, that two re-exports send to different
 * sections, because the search server reads names without case and would follow catalog order.
 * Links are read from the markdown as the twin reader parses it (`markdown-grammar.ts`), so code
 * holds none, and a relative or reference-style link and a bare URL, in prose or a table cell,
 * count.
 *
 * @param catalog - The catalog to check.
 * @param routes - The href of every route the docs site publishes as a page (`routes.ts`). Each must
 *   be a document, and each document one of them, so a page cannot be served without markdown and
 *   search cannot list a page the site does not serve.
 * @param siteFiles - The site path of every file served from `public/` that is not a document's
 *   twin, such as `/llms.txt`, which a link may name.
 * @param propAnchors - The anchor id of every prop row each page's API reference renders, keyed by
 *   the page's href. The catalog holds no prop names, so a prop link is checked against these.
 * @returns One line per problem, empty when the catalog may be written.
 */
export function catalogProblems(
  catalog: Catalog,
  routes: readonly string[],
  siteFiles: ReadonlySet<string>,
  propAnchors: ReadonlyMap<string, ReadonlySet<string>>
): readonly string[] {
  const problems: string[] = [];
  const documents = new Map<string, CatalogDocument>();
  for (const document of catalog.documents) {
    if (documents.has(document.href)) problems.push(`two documents share the href ${document.href}`);
    documents.set(document.href, document);
  }
  problems.push(...publicationProblems(routes, [...documents.keys()]));
  for (const document of catalog.documents) {
    if (document.sections.length === 0) problems.push(`the page ${document.href} has no sections`);
  }
  const reexported = new Map<
    string,
    { readonly page: string; readonly name: string; readonly target: string }
  >();
  for (const document of catalog.documents) {
    problems.push(...sectionProblems(document, { documents, siteFiles, propAnchors }));
    for (const { name, href, section } of document.reexports) {
      const target = `${href}#${section}`;
      if (!(documents.get(href)?.sections.some(({ id }) => id === section) ?? false)) {
        problems.push(`${document.href} re-exports ${name} as ${target}, which names no section`);
      }
      const earlier = reexported.get(name.toLowerCase());
      if (earlier === undefined) {
        reexported.set(name.toLowerCase(), { page: document.href, name, target });
      } else if (earlier.target !== target) {
        problems.push(
          `${earlier.page} re-exports ${earlier.name} as ${earlier.target}, and ${document.href} re-exports ${name} as ${target}`
        );
      }
    }
  }
  return problems;
}
