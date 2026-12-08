/**
 * Discovering the guidance pages and reading their frontmatter.
 *
 * A guidance page is a `page.mdx` whose href is `/components/<slug>/guidelines` or
 * `/patterns/<slug>`. Nothing lists them: this module picks them from the route inventory
 * (`routes.ts`), so a page is published the moment its file lands, and its route says what it is
 * (`src/lib/guidance.ts`).
 *
 * Each page opens with a `---` fenced frontmatter block:
 *
 * - `title` and `description`, which every guidance page declares;
 * - `covers`, a pattern's list of the component pages it uses, written `[button, loader]`;
 * - `order`, where a pattern sits in the Patterns group, which a pattern may leave out.
 *
 * A Guidelines page writes neither `covers` nor `order`, because its subject is its route.
 * Generation reads the page's sections with `prose-page.ts`, then {@link guidanceOutline} turns
 * the page and its sections into the outline `src/generated/guidance-outlines.ts` holds.
 */

import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import path from "node:path";

import type { CatalogSection } from "@elmeragroup/docs-catalog";

import { OVERVIEW_SECTION_ID } from "../../src/lib/anchors.ts";
import type { TocItem } from "../../src/lib/docs-model.ts";
import type { GuidanceOutline } from "../../src/lib/guidance.ts";
import { guidelinesHref, patternHref } from "../../src/lib/guidance.ts";
import type { GuidanceRoute } from "../../src/lib/page-routes.ts";

export type { GuidanceRoute };
import { pairedDemoIds } from "./do-and-dont-pairs.ts";
import { readText } from "./file-reads.ts";
import { splitFrontmatter } from "./page-frontmatter.ts";
import { repoRelative } from "./paths.ts";
import type { GroupRoute } from "./routes.ts";

/** What a guidance page's frontmatter declares. */
export type GuidanceFrontmatter = {
  readonly title: string;
  readonly description: string;
  /** A pattern's component slugs; empty on a Guidelines page. */
  readonly covers: readonly string[];
  /** A pattern's place in the Patterns group, or `null` when it names none. */
  readonly order: number | null;
};

/** One discovered guidance page: its route, its file and text, and its parsed frontmatter. */
export type GuidancePage = {
  readonly route: GuidanceRoute;
  readonly href: string;
  /** The page file's absolute path. */
  readonly file: string;
  /** The page file's repo-relative path, as failures name it. */
  readonly label: string;
  /** The page's text, frontmatter included. */
  readonly source: string;
  readonly frontmatter: GuidanceFrontmatter;
};

/** A guidance page whose frontmatter breaks a rule, with the reason. */
export class GuidanceFrontmatterProblem extends Error {
  /** The tag of this failure. */
  readonly _tag = "GuidanceFrontmatterProblem" as const;

  /** The page's file, as failures name it. */
  readonly label: string;

  /** What the frontmatter breaks. */
  readonly reason: string;

  /**
   * @param label - The page's file, as failures name it.
   * @param reason - What the frontmatter breaks.
   */
  constructor(label: string, reason: string) {
    super(`${label}: ${reason}`);
    this.label = label;
    this.reason = reason;
  }
}

/** A guidance route and the page file it holds. */
type GuidanceRouteFile = { readonly route: GuidanceRoute; readonly file: string };

/**
 * Each guidance page of the route inventory, as `routeFile` (`src/lib/page-routes.ts`) classifies
 * it, Guidelines pages first, each kind in slug order. A pattern inside a route group counts, and a
 * draft in a private `_folder` or a page under a slot does not.
 */
function guidanceRoutes(inventory: readonly GroupRoute[]): readonly GuidanceRouteFile[] {
  return inventory
    .flatMap(({ guidance, group, folder, file }) =>
      guidance === null ? [] : [{ route: guidance, file: path.join(group, folder, file) }]
    )
    .toSorted(
      (left, right) =>
        Number(left.route.kind === "pattern") - Number(right.route.kind === "pattern") ||
        routeSlug(left.route).localeCompare(routeSlug(right.route))
    );
}

function routeSlug(route: GuidanceRoute): string {
  return route.kind === "guidelines" ? route.component : route.slug;
}

/**
 * The route of a guidance page.
 *
 * @param route - What the page's route makes it.
 * @returns The page's href.
 */
export function guidanceHref(route: GuidanceRoute): string {
  return route.kind === "guidelines" ? guidelinesHref(route.component) : patternHref(route.slug);
}

/** A scalar's value without the quotes around it. */
function unquote(value: string): string {
  const trimmed = value.trim();
  const quote = trimmed.slice(0, 1);
  return trimmed.length >= 2 && (quote === '"' || quote === "'") && trimmed.endsWith(quote)
    ? trimmed.slice(1, -1)
    : trimmed;
}

/** The keys a guidance frontmatter may write. */
const KEYS = new Set(["title", "description", "covers", "order"]);

/**
 * Reads a guidance page's frontmatter: one `key: value` line per key. A key written as `key: >` or
 * as a bare `key:` takes the indented lines under it, joined by spaces, so a long description folds
 * and a long `covers` list wraps as the formatter writes it.
 *
 * @param text - The page's text.
 * @param route - What the page's route makes it.
 * @param label - The page's file, as failures name it.
 * @returns The frontmatter, or the first rule it breaks.
 */
export function parseGuidanceFrontmatter(
  text: string,
  route: GuidanceRoute,
  label: string
): Result.Result<GuidanceFrontmatter, GuidanceFrontmatterProblem> {
  const fail = (reason: string) => Result.fail(new GuidanceFrontmatterProblem(label, reason));
  let block: string;
  try {
    block = splitFrontmatter(text, label).frontmatter;
  } catch {
    return fail("a guidance page opens with a frontmatter block, fenced by --- lines");
  }
  const values = new Map<string, string>();
  const lines = block.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (line.trim() === "") continue;
    const match = /^([A-Za-z][\w-]*):\s*(.*)$/u.exec(line);
    const key = match?.[1];
    if (match === null || key === undefined) return fail(`unparsable frontmatter line: ${line}`);
    if (!KEYS.has(key)) return fail(`unknown frontmatter key "${key}"; write ${[...KEYS].join(", ")}`);
    if (values.has(key)) return fail(`repeats the frontmatter key "${key}"`);
    let value = (match[2] ?? "").trim();
    if (value === ">" || value === "") {
      const folded: string[] = [];
      while (index + 1 < lines.length && (lines[index + 1] ?? "").startsWith("  ")) {
        index += 1;
        folded.push((lines[index] ?? "").trim());
      }
      value = folded.join(" ");
    }
    values.set(key, value);
  }
  const title = unquote(values.get("title") ?? "");
  const description = unquote(values.get("description") ?? "");
  if (title === "") return fail('the frontmatter key "title" is required');
  if (description === "") return fail('the frontmatter key "description" is required');
  const coversText = values.get("covers");
  const orderText = values.get("order");
  if (route.kind === "guidelines") {
    if (coversText !== undefined || orderText !== undefined) {
      return fail("a Guidelines page names neither covers nor order, because its route names its subject");
    }
    return Result.succeed({ title, description, covers: [], order: null });
  }
  if (coversText === undefined) return fail('a pattern names the components it uses in "covers"');
  const list = /^\[(.*)\]$/u.exec(coversText);
  if (list === null) return fail('write "covers" as a list of component slugs, such as [button, loader]');
  const covers = (list[1] ?? "")
    .split(",")
    .map(unquote)
    .filter((slug) => slug !== "");
  if (covers.length === 0) return fail('"covers" names no component');
  if (new Set(covers).size !== covers.length) return fail('"covers" names a component twice');
  if (orderText === undefined) return Result.succeed({ title, description, covers, order: null });
  const order = Number(orderText);
  if (!/^\d+$/u.test(orderText) || !Number.isSafeInteger(order)) {
    return fail(`"order" is ${orderText}; write a whole number from 0 to ${String(Number.MAX_SAFE_INTEGER)}`);
  }
  return Result.succeed({ title, description, covers, order });
}

/** The guidance pages that read, and the problems of the pages that did not. */
export type GuidanceDiscovery = {
  readonly pages: readonly GuidancePage[];
  readonly problems: readonly string[];
};

/**
 * The guidance page one route holds, or the problem that keeps it off the site: frontmatter that
 * breaks a rule, a Guidelines page beside no component page, or `covers` that names a slug no
 * component page has.
 */
function readGuidancePage(
  { route, file }: GuidanceRouteFile,
  source: string,
  components: ReadonlySet<string>
): Result.Result<GuidancePage, string> {
  const label = repoRelative(file);
  const frontmatter = parseGuidanceFrontmatter(source, route, label);
  if (Result.isFailure(frontmatter)) return Result.fail(frontmatter.failure.message);
  if (route.kind === "guidelines" && !components.has(route.component)) {
    return Result.fail(
      `${label}: a Guidelines page sits beside a component page, and ${route.component} has none`
    );
  }
  const unknown = frontmatter.success.covers.filter((slug) => !components.has(slug));
  if (unknown.length > 0) {
    return Result.fail(`${label}: "covers" names ${unknown.join(", ")}, which no component page has`);
  }
  return Result.succeed({
    route,
    href: guidanceHref(route),
    file,
    label,
    source,
    frontmatter: frontmatter.success,
  });
}

/**
 * Every guidance page the route inventory holds, with its frontmatter read. A page whose frontmatter
 * breaks a rule, or whose `covers` names a slug that is no component page, adds its problem.
 *
 * @param components - The slug of every component page.
 * @param inventory - The route groups' page routes (`routes.ts`).
 * @returns The pages that read, Guidelines pages first, each kind in slug order, and the problems
 *   of the pages that did not, or the first file that could not be read.
 */
export const discoverGuidancePages = Effect.fnUntraced(function* (
  components: ReadonlySet<string>,
  inventory: readonly GroupRoute[]
) {
  const pages: GuidancePage[] = [];
  const problems: string[] = [];
  for (const routeFile of guidanceRoutes(inventory)) {
    const page = readGuidancePage(routeFile, yield* readText(routeFile.file), components);
    if (Result.isFailure(page)) problems.push(page.failure);
    else pages.push(page.success);
  }
  const discovery: GuidanceDiscovery = { pages, problems };
  return discovery;
});

/** A section's heading as the TOC shows it: its first line without the hashes and code ticks. */
function headingText(section: CatalogSection): string {
  const [first = ""] = section.markdown.split("\n", 1);
  return first
    .replace(/^#+\s*/u, "")
    .replaceAll("`", "")
    .trim();
}

/**
 * The TOC of a page's sections: each second-level section after the lead, with its subsections.
 *
 * @param sections - The sections the prose reader read off the page.
 * @param unlisted - The ids of sections the page shows no heading for, such as a comparison demo
 *   whose cards name its cases; none by default.
 * @returns The On this page entries, in page order.
 */
export function tocOf(
  sections: readonly CatalogSection[],
  unlisted: ReadonlySet<string> = new Set()
): readonly TocItem[] {
  const items: { entry: TocItem; children: TocItem[] }[] = [];
  for (const section of sections) {
    if (section.id === OVERVIEW_SECTION_ID || unlisted.has(section.id)) continue;
    const entry = { id: section.id, title: headingText(section) };
    if (section.depth === 2) items.push({ entry, children: [] });
    else items.at(-1)?.children.push(entry);
  }
  return items.map(({ entry, children }) => (children.length === 0 ? entry : { ...entry, children }));
}

/**
 * The outline of one guidance page, which the site reads from `src/generated/guidance-outlines.ts`.
 *
 * @param page - The discovered page.
 * @param sections - The sections the prose reader read off it.
 * @returns The page's outline.
 */
export function guidanceOutline(page: GuidancePage, sections: readonly CatalogSection[]): GuidanceOutline {
  const { title, description, covers, order } = page.frontmatter;
  const common = {
    href: page.href,
    title,
    description,
    markdownUrl: `${page.href}.md`,
    // A comparison's heading is visually hidden, so the column lists the section around it. The pair
    // reader reads the body, as the prose reader does: the frontmatter is not MDX.
    sections: tocOf(sections, pairedDemoIds(splitFrontmatter(page.source, page.label).body)),
  };
  return page.route.kind === "guidelines"
    ? { ...common, kind: "guidelines", component: page.route.component }
    : { ...common, kind: "pattern", slug: page.route.slug, covers, order };
}
