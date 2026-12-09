/**
 * The guidance pages: a component's Guidelines and the patterns.
 *
 * A guidance page is an authored `page.mdx` at one of two routes, and the route says what it is:
 * `/components/<slug>/guidelines` holds the design choices within one component, and
 * `/patterns/<slug>` a workflow across several. Nothing lists them by hand. The generation pass
 * globs the routes (`scripts/lib/guidance-pages.ts`), reads each page's frontmatter and sections,
 * and writes their outlines to `src/generated/guidance-outlines.ts`, which the nav, the TOC, the
 * view strip, the metadata and the Open Graph cards read.
 *
 * This module holds the outline's type and the routes, and imports nothing generated, so the
 * generation pass and the client can both call it.
 */

import type { TocItem } from "./docs-model";
import { GUIDELINES_SEGMENT, PATTERNS_HREF } from "./page-routes";
import { componentHref } from "./pages";

/** What a guidance page's outline holds whatever its kind. */
type OutlineFields = {
  /** The page's route. */
  readonly href: string;
  /** The page's title, from its frontmatter, as metadata, search and the markdown twin name it. */
  readonly title: string;
  /** The page's one-line description, from its frontmatter, which it shows as its lede. */
  readonly description: string;
  /** The page's markdown twin. */
  readonly markdownUrl: string;
  /** The page's second-level sections, in page order, for the On this page column. */
  readonly sections: readonly TocItem[];
};

/** A component's Guidelines page. */
export type GuidelinesOutline = OutlineFields & {
  readonly kind: "guidelines";
  /** The slug of the component page it belongs to. */
  readonly component: string;
};

/** A pattern page. */
export type PatternOutline = OutlineFields & {
  readonly kind: "pattern";
  /** The pattern's slug, its route segment under `/patterns`. */
  readonly slug: string;
  /** The slugs of the component pages the pattern uses, in the order its frontmatter lists them. */
  readonly covers: readonly string[];
  /**
   * Where the pattern sits in the Patterns nav group and index, lowest first, or `null` when its
   * frontmatter names no `order`, which sorts it after every ordered pattern.
   */
  readonly order: number | null;
};

/** One guidance page, as the generated outline describes it. */
export type GuidanceOutline = GuidelinesOutline | PatternOutline;

/**
 * The route of a component's Guidelines page.
 *
 * @param slug - The component page's slug.
 * @returns The route, such as `/components/button/guidelines`.
 */
export function guidelinesHref(slug: string): string {
  return `${componentHref(slug)}/${GUIDELINES_SEGMENT}`;
}

/**
 * The route of a pattern page.
 *
 * @param slug - The pattern's slug.
 * @returns The route, such as `/patterns/loading`.
 */
export function patternHref(slug: string): string {
  return `${PATTERNS_HREF}/${slug}`;
}

/**
 * The pattern pages in nav order: by their frontmatter `order`, unordered ones last, then by title.
 *
 * @param outlines - Every guidance page's outline.
 * @returns The pattern pages, in the order the nav and the index list them.
 */
export function patternsInOrder(outlines: readonly GuidanceOutline[]): readonly PatternOutline[] {
  return outlines
    .filter((outline): outline is PatternOutline => outline.kind === "pattern")
    .toSorted(
      (left, right) => compareOrder(left.order, right.order) || left.title.localeCompare(right.title)
    );
}

/** Compares two frontmatter orders: an explicit order before an omitted one, then the lower first. */
function compareOrder(left: number | null, right: number | null): number {
  if (left === null || right === null) return Number(left === null) - Number(right === null);
  return left - right;
}
