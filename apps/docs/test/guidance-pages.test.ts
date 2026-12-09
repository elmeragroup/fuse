import * as Result from "effect/Result";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { guidanceOutline, parseGuidanceFrontmatter } from "../scripts/lib/guidance-pages.ts";
import type { GuidancePage, GuidanceRoute } from "../scripts/lib/guidance-pages.ts";
import { GUIDANCE_OUTLINES } from "../src/generated/guidance-outlines";
import type { GuidanceOutline } from "../src/lib/guidance.ts";
import { patternsInOrder } from "../src/lib/guidance.ts";

const PATTERN: GuidanceRoute = { kind: "pattern", slug: "loading" };
const GUIDELINES: GuidanceRoute = { kind: "guidelines", component: "button" };

/** The page text a frontmatter block opens, from its lines. */
function page(lines: readonly string[]): string {
  return ["---", ...lines, "---", "", '<DocsPage href="/x">', "", "</DocsPage>", ""].join("\n");
}

/** The parsed frontmatter, or the reason it failed. */
function parse(lines: readonly string[], route: GuidanceRoute) {
  const parsed = parseGuidanceFrontmatter(page(lines), route, "page.mdx");
  return Result.isSuccess(parsed) ? parsed.success : parsed.failure.reason;
}

// Unit under test: parseGuidanceFrontmatter. Oracle: the frontmatter rules its module doc states,
// with each expected value and reason written out by hand.
describe("guidance frontmatter", () => {
  it("reads a pattern's title, folded description, covers and order", () => {
    expect(
      parse(
        [
          'title: "Loading"',
          "description: >",
          "  Skeleton or Loader,",
          "  and pending buttons.",
          "covers: [skeleton, 'loader']",
          "order: 3",
        ],
        PATTERN
      )
    ).toEqual({
      title: "Loading",
      description: "Skeleton or Loader, and pending buttons.",
      covers: ["skeleton", "loader"],
      order: 3,
    });
    expect(parse(["title: Loading", "description: Waiting.", "covers: [loader]"], PATTERN)).toMatchObject({
      order: null,
    });
  });

  it("reads covers wrapped across lines, as oxfmt wraps a long list", () => {
    expect(
      parse(
        [
          "title: Forms",
          "description: Fields.",
          "covers:",
          "  [",
          "    form,",
          "    field,",
          "  ]",
          "order: 1",
        ],
        PATTERN
      )
    ).toEqual({ title: "Forms", description: "Fields.", covers: ["form", "field"], order: 1 });
  });

  it.each([
    {
      rule: "no title",
      lines: ["description: Waiting.", "covers: [loader]"],
      route: PATTERN,
      reason: 'the frontmatter key "title" is required',
    },
    {
      rule: "a key the page cannot write",
      lines: ["title: A", "description: B", "covers: [loader]", "author: me"],
      route: PATTERN,
      reason: 'unknown frontmatter key "author"; write title, description, covers, order',
    },
    {
      rule: "a pattern with no covers",
      lines: ["title: A", "description: B"],
      route: PATTERN,
      reason: 'a pattern names the components it uses in "covers"',
    },
    {
      rule: "covers written as a scalar",
      lines: ["title: A", "description: B", "covers: loader"],
      route: PATTERN,
      reason: 'write "covers" as a list of component slugs, such as [button, loader]',
    },
    {
      rule: "a component covered twice",
      lines: ["title: A", "description: B", "covers: [loader, loader]"],
      route: PATTERN,
      reason: '"covers" names a component twice',
    },
    {
      rule: "an order that is no whole number",
      lines: ["title: A", "description: B", "covers: [loader]", "order: 2.5"],
      route: PATTERN,
      reason: '"order" is 2.5; write a whole number from 0 to 9007199254740991',
    },
    {
      rule: "an order past the integers a number holds exactly",
      lines: ["title: A", "description: B", "covers: [loader]", "order: 9007199254740993"],
      route: PATTERN,
      reason: '"order" is 9007199254740993; write a whole number from 0 to 9007199254740991',
    },
    {
      rule: "covers on a Guidelines page",
      lines: ["title: A", "description: B", "covers: [button]"],
      route: GUIDELINES,
      reason: "a Guidelines page names neither covers nor order, because its route names its subject",
    },
  ])("fails $rule", ({ lines, route, reason }) => {
    expect(parse(lines, route)).toBe(reason);
  });

  it("reads a page that opens with a byte-order mark, as an editor may save it", () => {
    const parsed = parseGuidanceFrontmatter(
      `\uFEFF${page(["title: Loading", "description: Waiting.", "covers: [loader]"])}`,
      PATTERN,
      "page.mdx"
    );
    expect(Result.isSuccess(parsed) ? parsed.success.title : parsed.failure.reason).toBe("Loading");
  });

  it("reads a page saved with CRLF line breaks, which the MDX compiler accepts", () => {
    const parsed = parseGuidanceFrontmatter(
      page(["title: Loading", "description: Waiting.", "covers: [loader]", "order: 2"]).replaceAll(
        "\n",
        "\r\n"
      ),
      PATTERN,
      "page.mdx"
    );
    expect(Result.isSuccess(parsed) ? parsed.success : parsed.failure.reason).toEqual({
      title: "Loading",
      description: "Waiting.",
      covers: ["loader"],
      order: 2,
    });
  });

  it("fails a page with no frontmatter block", () => {
    const parsed = parseGuidanceFrontmatter('<DocsPage href="/x">\n</DocsPage>\n', GUIDELINES, "page.mdx");
    expect(Result.isFailure(parsed) ? parsed.failure.reason : "parsed").toBe(
      "a guidance page opens with a frontmatter block, fenced by --- lines"
    );
  });
});

// Unit under test: patternsInOrder. Oracle: the order rule its doc states, by frontmatter `order`,
// unordered patterns last, then by title, with the expected order written out by hand.
describe("pattern order", () => {
  const outline = (slug: string, title: string, order: number | null): GuidanceOutline => ({
    kind: "pattern",
    slug,
    href: `/patterns/${slug}`,
    title,
    description: "",
    markdownUrl: `/patterns/${slug}.md`,
    sections: [],
    covers: ["button"],
    order,
  });

  it("orders the patterns by frontmatter order, unordered ones last, then by title, and drops Guidelines pages", () => {
    const guidelines: GuidanceOutline = {
      kind: "guidelines",
      component: "button",
      href: "/components/button/guidelines",
      title: "Button guidelines",
      description: "",
      markdownUrl: "/components/button/guidelines.md",
      sections: [],
    };
    const ordered = patternsInOrder([
      outline("zeta", "Zeta", null),
      guidelines,
      outline("forms", "Forms", 2),
      outline("alpha", "Alpha", null),
      outline("loading", "Loading", 0),
      outline("feedback", "Feedback", 2),
      outline("last", "Last", Number.MAX_SAFE_INTEGER),
    ]);
    // The largest order the parser accepts still sorts before every unordered pattern.
    expect(ordered.map(({ slug }) => slug)).toEqual([
      "loading",
      "feedback",
      "forms",
      "last",
      "alpha",
      "zeta",
    ]);
  });
});

// Unit under test: guidanceOutline. Oracle: the On this page entries below, written by hand. A
// comparison's heading is visually hidden, so its paired demo leaves the column.
describe("a guidance page's On this page entries", () => {
  it("leave out a paired demo when the description holds braces MDX cannot read", () => {
    const source = [
      "---",
      "title: Button",
      "description: When to use a {Button label}.",
      "---",
      "",
      '<DocsPage href="/components/button/guidelines">',
      "",
      '<h2 id="write-the-label">Write the label</h2>',
      "",
      "<DoAndDont>",
      "",
      '<Demo page="/components/button/guidelines" id="label-do-and-dont" title="Write the label" level={3} file="label.tsx">',
      "  <Label />",
      "</Demo>",
      "",
      "- Do name the action.",
      "- Don't write OK.",
      "",
      "</DoAndDont>",
      "",
      '<h2 id="after">After</h2>',
      "",
      "</DocsPage>",
      "",
    ].join("\n");
    const page: GuidancePage = {
      route: GUIDELINES,
      href: "/components/button/guidelines",
      file: "/docs/components/button/guidelines/page.mdx",
      label: "components/button/guidelines/page.mdx",
      source,
      frontmatter: { title: "Button", description: "When to use a {Button label}.", covers: [], order: null },
    };
    const section = (id: string, depth: 2 | 3, heading: string) => ({ id, depth, markdown: heading });
    const outline = guidanceOutline(page, [
      section("overview", 2, "## Overview"),
      section("write-the-label", 2, "## Write the label"),
      section("label-do-and-dont", 3, "### Write the label"),
      section("after", 2, "## After"),
    ]);
    expect(outline.sections).toEqual([
      { id: "write-the-label", title: "Write the label" },
      { id: "after", title: "After" },
    ]);
  });
});

// Unit under test: the outlines generation writes to `src/generated/guidance-outlines.ts`. Oracle:
// the `id` of each `<Demo>` between a page's `<DoAndDont>` tags, read off its `page.mdx` with a
// regular expression. No entry, and no entry's child, names one.
it("leaves every paired demo of every guidance page out of its On this page entries", () => {
  const appRoot = join(dirname(fileURLToPath(import.meta.url)), "../src/app/(docs)");
  const listed = (outline: GuidanceOutline) =>
    outline.sections.flatMap((entry) => [entry.id, ...(entry.children ?? []).map(({ id }) => id)]);
  const pairedIds = GUIDANCE_OUTLINES.flatMap((outline) => {
    const source = readFileSync(join(appRoot, outline.href, "page.mdx"), "utf8");
    const pairs = [...source.matchAll(/<DoAndDont>([\s\S]*?)<\/DoAndDont>/gu)].map(([, pair = ""]) => pair);
    return pairs.flatMap((pair) =>
      [...pair.matchAll(/<Demo\b[^>]*?\bid="([^"]+)"/gu)].map(([, id = ""]) => ({ outline, id }))
    );
  });
  expect(pairedIds.length).toBeGreaterThan(0);
  expect(pairedIds.filter(({ outline, id }) => listed(outline).includes(id)).map(({ id }) => id)).toEqual([]);
});
