/**
 * The Patterns section's own layout facts: which routes are pattern pages, and the on-page TOC of
 * each one.
 *
 * A pattern page is hand-written TSX rather than a generated component outline, so its TOC lives
 * here. The page writes each heading through `PatternHeading` or `PatternDemo`, which take the
 * heading's title from this table by its id and throw on an id the table does not hold, so the
 * TOC and the page cannot name a section differently.
 */

import type { TocItem } from "./docs-model";

/** The Patterns index; every pattern page sits under it. */
export const PATTERNS_HREF = "/patterns";

/** Where the repo's files are browsed, for the pages' "View source" and demo file links. */
export const REPO_BLOB_BASE = "https://github.com/elmeragroup/fuse/blob/main";

/** The pattern pages' sections, in page order, by route. */
const PATTERN_TOC = {
  "/patterns": [
    { id: "patterns", title: "Patterns" },
    { id: "page-anatomy", title: "What every pattern page covers" },
    { id: "suggest", title: "Suggest a pattern" },
  ],
  "/patterns/forms": [
    { id: "when-to-use", title: "When to use" },
    { id: "anatomy", title: "Anatomy" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/feedback": [
    { id: "when-to-use", title: "When to use which" },
    { id: "example", title: "Example" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/loading": [
    { id: "when-to-use", title: "When to use which" },
    { id: "example", title: "Example" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/empty-and-error-states": [
    { id: "four-reasons", title: "Four reasons for nothing" },
    { id: "first-use", title: "First use" },
    { id: "anatomy", title: "Anatomy" },
    { id: "no-results", title: "No results" },
    { id: "behaviour", title: "Behaviour" },
    { id: "failed-load", title: "Failed load" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/destructive-actions": [
    { id: "choose-by-loss", title: "Choose by what can be lost" },
    { id: "undo", title: "Undo" },
    { id: "second-press", title: "Second press" },
    { id: "write-the-consequence", title: "Write the consequence" },
    { id: "dialog", title: "Dialog" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/data-display": [
    { id: "when-to-use", title: "When to use" },
    { id: "anatomy", title: "Anatomy" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/app-shell-and-navigation": [
    { id: "when-to-use", title: "When to use" },
    { id: "anatomy", title: "Anatomy" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
  "/patterns/sign-in-and-signing": [
    { id: "when-to-use", title: "When to use" },
    { id: "method-marks", title: "Method marks" },
    { id: "flow", title: "The flow" },
    { id: "behaviour", title: "Behaviour" },
    { id: "do-and-dont", title: "Do and don't" },
    { id: "accessibility", title: "Accessibility" },
    { id: "components-used", title: "Components used" },
    { id: "related", title: "Related" },
  ],
} as const satisfies Record<string, readonly TocItem[]>;

/**
 * Whether a route is the Patterns index or a pattern page, which lay out on the wider patterns
 * columns.
 *
 * @param pathname - The route on screen.
 * @returns Whether the route is in the Patterns section.
 */
export function isPatternPage(pathname: string): boolean {
  return pathname === PATTERNS_HREF || pathname.startsWith(`${PATTERNS_HREF}/`);
}

/**
 * The on-page TOC of a pattern page.
 *
 * @param pathname - The route on screen.
 * @returns The page's sections, or none off the Patterns section.
 */
export function patternToc(pathname: string): readonly TocItem[] {
  return Object.entries(PATTERN_TOC).find(([href]) => href === pathname)?.[1] ?? [];
}

/**
 * One section of a pattern page, by its heading id.
 *
 * @param href - The page's route.
 * @param id - The section's heading id.
 * @returns The section's TOC entry; throws when the page's TOC has none, so the build fails.
 */
export function requirePatternSection(href: string, id: string): TocItem {
  const section = patternToc(href).find((item) => item.id === id);
  if (section === undefined) {
    throw new Error(`${href} has no section "${id}" in its TOC (src/lib/pattern-pages.ts)`);
  }
  return section;
}
