import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { resolveComponentPaths } from "../scripts/lib/components.ts";
import { COMPONENT_PAGES } from "../src/generated/component-pages";
import { GUIDANCE_OUTLINES } from "../src/generated/guidance-outlines";
import { SEARCH_ENTRIES } from "../src/generated/search-index";
import type { ComponentApiArtifact, SearchEntry } from "../src/lib/docs-model";
import type { PatternOutline } from "../src/lib/guidance";
import { HOME_PAGE, STATIC_PAGES } from "../src/lib/pages";
import { matchesEveryToken, queryTokens, rankEntries } from "../src/lib/search";
import { STUDIO_PAGES } from "../src/studio/registration";
import { ALIAS_PAGES, GUIDELINES_INVENTORY } from "./component-inventory";
import { docsBaseUrl } from "./docs-server";

/** Every pattern page the generated outline holds. */
const PATTERN_OUTLINES = GUIDANCE_OUTLINES.filter((page): page is PatternOutline => page.kind === "pattern");
const PATTERN_HREFS: ReadonlySet<string> = new Set(PATTERN_OUTLINES.map((pattern) => pattern.href));

describe("search index", () => {
  it("lists every pattern page once, in its frontmatter order", () => {
    // Oracle: each pattern's own `order`, which must not fall along the index, with an unordered
    // pattern after every ordered one.
    const patterns = SEARCH_ENTRIES.filter((entry) => PATTERN_HREFS.has(entry.href));
    expect(patterns.map((entry) => entry.href).toSorted()).toEqual([...PATTERN_HREFS].toSorted());
    const orders = patterns.map(
      (entry) =>
        PATTERN_OUTLINES.find((pattern) => pattern.href === entry.href)?.order ?? Number.POSITIVE_INFINITY
    );
    expect(orders).toEqual(orders.toSorted((left, right) => left - right));
  });

  it("is generated from the page manifests, with nothing else in it", () => {
    expect(SEARCH_ENTRIES.map((entry) => entry.href)).toEqual([
      HOME_PAGE.href,
      ...STATIC_PAGES.filter((page) => page.group !== "blocks").map((page) => page.href),
      // The patterns follow their index, in the order the next case checks.
      ...SEARCH_ENTRIES.filter((entry) => PATTERN_HREFS.has(entry.href)).map((entry) => entry.href),
      ...STUDIO_PAGES.map((page) => page.href),
      // A reviewed component with a Guidelines page is found twice: its Code page, then its
      // Guidelines page.
      ...COMPONENT_PAGES.flatMap((component) =>
        GUIDELINES_INVENTORY.includes(component.slug)
          ? [`/components/${component.slug}`, `/components/${component.slug}/guidelines`]
          : [`/components/${component.slug}`]
      ),
      "/blocks/app-shell",
    ]);
  });

  it("carries a group, a description and match keywords on every entry", () => {
    for (const entry of SEARCH_ENTRIES) {
      expect(
        ["Overview", "Foundations", "Handbook", "Patterns", "Studio", "Components", "Blocks"],
        entry.href
      ).toContain(entry.group);
      expect(entry.title, entry.href).not.toBe("");
      expect(entry.description, entry.href).not.toBe("");
      expect(entry.keywords.length, entry.href).toBeGreaterThan(0);
    }
  });

  it("indexes each component under its import specifier and API part names", () => {
    // An extra entry a page documents, such as CommandVirtual on the Command page, is indexed too.
    const command = SEARCH_ENTRIES.find((candidate) => candidate.href === "/components/command");
    expect(command?.keywords).toEqual(
      expect.arrayContaining(["@elmeragroup/fuse/command-virtual", "CommandVirtual.List"])
    );
    for (const component of COMPONENT_PAGES) {
      const entry = SEARCH_ENTRIES.find((candidate) => candidate.title === component.title);
      expect(entry, component.slug).toBeDefined();
      const { apis } = resolveComponentPaths(component.slug);
      for (const { entry: specifier } of apis) expect(entry?.keywords).toContain(specifier);
      // An alias page has no parts of its own.
      if (ALIAS_PAGES.has(component.slug)) continue;
      // Oracle: the committed API artifacts, the page's own and each extra entry's, which own the
      // part names.
      for (const { apiFile } of apis) {
        // SAFETY: generation rewrites any committed artifact that disagrees with its serialiser,
        // and the drift check (`api-artifact.test.ts`) fails on that rewrite.
        const api = JSON.parse(readFileSync(apiFile, "utf8")) as ComponentApiArtifact;
        for (const name of api.parts.map((part) => part.name)) {
          expect(entry?.keywords, name).toContain(name);
        }
      }
    }
  });

  it.each(SEARCH_ENTRIES.map((entry) => entry.href))("resolves %s instead of 404ing", async (href) => {
    const response = await fetch(new URL(href, docsBaseUrl()));
    await response.arrayBuffer();
    expect(response.ok, `${href} responded ${String(response.status)}`).toBe(true);
  });
});

/** Every index page `query` matches, best first. */
function search(query: string): readonly SearchEntry[] {
  return rankEntries(SEARCH_ENTRIES, queryTokens(query), SEARCH_ENTRIES.length);
}

describe("search matching", () => {
  it.each([
    ["ranks a title prefix above a body mention", "token", "/handbook/tokens"],
    ["finds a component page by its title", "dialog", "/components/dialog"],
    [
      "finds a component page by its import specifier",
      "@elmeragroup/fuse/scroll-area",
      "/components/scroll-area",
    ],
    ["finds the theme studio by its title", "studio", "/studio"],
    ["finds the theme studio by what it is", "playground", "/studio"],
    ["finds a block by its title", "app shell", "/blocks/app-shell"],
    ["finds a block by what it is", "template", "/blocks/app-shell"],
    ["finds an alias page by its own part name", "BarChart.Root", "/components/bar-chart"],
    ["finds an alias page by its own part name", "LineChart.Line", "/components/line-chart"],
    ["finds an alias page by its own part name", "AreaChart.Area", "/components/area-chart"],
  ] as const)("%s: %s → %s", (_case, query, href) => {
    expect(search(query)[0]?.href).toBe(href);
  });

  it("narrows on every token rather than widening", () => {
    const both = search("theme matrix");
    expect(both.map((entry) => entry.href)).toContain("/handbook/theme-matrix");
    expect(both.length).toBeLessThan(search("theme").length);
  });

  it("returns nothing for a query no page matches", () => {
    expect(search("zzzz-no-such-page")).toEqual([]);
  });

  it.each([
    ["every word, in any order", "neutral telinet", true],
    ["regardless of case", "TELINET", true],
    ["a blank query", "  ", true],
    ["not when one word is missing", "telinet company", false],
  ] as const)("matches a row's text on %s: %s → %s", (_case, query, expected) => {
    expect(matchesEveryToken("Telinet · Private · Neutral", query)).toBe(expected);
  });
});
