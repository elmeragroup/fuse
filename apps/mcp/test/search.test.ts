import { describe, expect, it } from "vitest";

import type { CatalogDocument } from "@elmeragroup/docs-catalog";

import { buildIndex, search } from "../src/search.ts";
import { catalog } from "./fixtures.ts";

// Unit under test: the search ranking. Oracle: hand-written expectations over the fixture
// catalog. A query that names a page lands on its lead section, the words beyond the title pick
// the section, a word that asks for the API picks an API part, and equal scores keep catalog order.

const index = buildIndex(catalog.documents);

const hrefs = (query: string, limit = 8) => search(index, query, limit).hits.map((hit) => hit.href);

/** A page with one section per markdown body, each under a heading of its own. */
function page(href: string, ...bodies: readonly string[]): CatalogDocument {
  return {
    href,
    title: href.slice(1),
    group: "Components",
    description: "",
    keywords: [],
    sections: bodies.map((body, at) => ({
      id: `part-${String(at + 1)}`,
      depth: 2,
      markdown: `## Part ${String(at + 1)}\n\n${body}`,
    })),
  };
}

describe("search", () => {
  it("lands on the lead section of the page a query names", () => {
    expect(hrefs("select", 1)).toEqual(["/components/select#overview"]);
  });

  it("picks the section that matches the words beyond the title", () => {
    expect(hrefs("button pending", 1)).toEqual(["/components/button#pending"]);
    expect(hrefs("button disabled", 1)).toEqual(["/components/button#disabled"]);
  });

  it("picks an API part when the query asks for a prop", () => {
    expect(hrefs("button pending prop", 1)).toEqual(["/components/button#api-button"]);
    expect(hrefs("select onValueChange", 1)).toEqual(["/components/select#api-select-root"]);
  });

  it("finds a page from a description in other forms of its words", () => {
    expect(hrefs("picking options from lists", 1)).toEqual(["/components/select#overview"]);
  });

  it("finds the quick start for setting up, though it has no sections", () => {
    expect(hrefs("how do I set up fuse", 1)).toEqual(["/quick-start"]);
  });

  it("returns one hit per page and nothing for a query without terms", () => {
    expect(hrefs("button")).toEqual(["/components/button#overview"]);
    expect(hrefs("the and of")).toEqual([]);
  });

  it("keeps catalog order between pages that score the same", () => {
    const twin = (href: string): CatalogDocument => ({
      href,
      title: "Twin",
      group: "Components",
      description: "Same text.",
      keywords: [],
      sections: [{ id: "overview", depth: 2, markdown: "# Twin\n\nSame text." }],
    });
    const twins = buildIndex([twin("/b"), twin("/a")]);
    expect(search(twins, "twin", 2).hits.map((hit) => hit.href)).toEqual(["/b#overview", "/a#overview"]);
  });

  it("shows a title with the section heading and an excerpt around the match", () => {
    expect(search(index, "button disabled", 1).hits).toEqual([
      {
        title: "Button › Disabled",
        href: "/components/button#disabled",
        excerpt: "A disabled button ignores presses.",
        missing: [],
      },
    ]);
  });

  it.each([
    { query: "Pending Buttons with themes", href: "/components/button#pending", missing: ["themes"] },
    { query: "button getting started", href: "/components/button#overview", missing: ["getting started"] },
    { query: "set up a kanban board", href: "/quick-start", missing: ["kanban", "board"] },
    { query: "set up/kanban", href: "/quick-start", missing: ["kanban"] },
    { query: "button café?", href: "/components/button#overview", missing: ["café"] },
    {
      query: "button GETTING STARTED getting started",
      href: "/components/button#overview",
      missing: ["GETTING STARTED"],
    },
  ])("names the words $missing, as written, that the hit for $query lacks", ({ query, href, missing }) => {
    const hit = search(index, query, 8).hits.find((candidate) => candidate.href === href);
    expect(hit?.missing).toEqual(missing);
  });

  it("counts a part name among a page's keywords as held", () => {
    const gauge: CatalogDocument = {
      href: "/gauge",
      title: "Gauge",
      group: "Components",
      description: "",
      keywords: ["Gauge.Needle"],
      sections: [{ id: "overview", depth: 2, markdown: "# Gauge\n\nShows a dial." }],
    };
    expect(search(buildIndex([gauge]), "Gauge.Needle dial", 1).hits).toMatchObject([
      { href: "/gauge#overview", missing: [] },
    ]);
  });

  it("tells whether a page beyond the limit holds every word", () => {
    // Needle ranks first on its title, and only Sewing holds "thread".
    const needle: CatalogDocument = { ...page("/needle", "Sharp."), title: "Needle" };
    const sewing = page("/sewing", "A needle pulls the thread.");
    const { hits, anyPageHoldsAll } = search(buildIndex([needle, sewing]), "needle thread", 1);
    expect({ hits: hits.map((hit) => [hit.href, hit.missing]), anyPageHoldsAll }).toEqual({
      hits: [["/needle#part-1", ["thread"]]],
      anyPageHoldsAll: true,
    });
  });

  it.each([
    { query: "frosted tooltip", href: "/chart#frosted-tooltip" },
    { query: "inline text", href: "/span#part-1" },
  ])("ranks a title with a heading or description that holds all of $query first", ({ query, href }) => {
    // Tooltip's title holds one word. Chart's demo heading and Text Field's holds the rest, and
    // Span's description holds the whole query.
    const tooltip: CatalogDocument = { ...page("/tooltip", "A tooltip shows a label."), title: "Tooltip" };
    const chart: CatalogDocument = {
      ...page("/chart", "Plots data."),
      title: "Chart",
      sections: [
        { id: "overview", depth: 2, markdown: "# Chart\n\nPlots data." },
        { id: "frosted-tooltip", depth: 2, markdown: "## Frosted tooltip\n\nBlurs what is behind it." },
      ],
    };
    const span: CatalogDocument = {
      ...page("/span", "Wraps a run."),
      title: "Span",
      description: "Inline text.",
    };
    const textField: CatalogDocument = {
      ...page("/text-field", "Takes a value."),
      title: "Text Field",
      sections: [
        { id: "overview", depth: 2, markdown: "# Text Field\n\nTakes a value." },
        { id: "inline", depth: 2, markdown: "## Inline\n\nSits in a sentence." },
      ],
    };
    const pages = buildIndex([tooltip, chart, textField, span]);
    expect(search(pages, query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it.each([
    { query: "AreaChart.Marker", href: "/chart#api-chart-marker" },
    { query: "AreaChart.Marker stacked", href: "/area-chart#stacked" },
  ])("lands the re-exported part in $query on the section that holds the query", ({ query, href }) => {
    // Area Chart lists its parts but documents none. Chart documents both, and Clock documents
    // only a marker, so Chart alone owns them. Only Area Chart's demo holds "stacked".
    const chart: CatalogDocument = {
      ...page("/chart", "Plots data."),
      title: "Chart",
      sections: [
        { id: "overview", depth: 2, markdown: "# Chart\n\nPlots data." },
        { id: "api-chart-marker", depth: 3, markdown: "### Chart.Marker\n\nDraws a mark at a point." },
        { id: "api-chart-line", depth: 3, markdown: "### Chart.Line\n\nDraws a series." },
      ],
    };
    const clock: CatalogDocument = {
      ...page("/clock", "Plots a day."),
      title: "Clock",
      sections: [{ id: "api-clock-marker", depth: 3, markdown: "### Clock.Marker\n\nMarks an hour." }],
    };
    const areaChart: CatalogDocument = {
      ...page("/area-chart", "Fills under a series."),
      title: "Area Chart",
      keywords: ["AreaChart.Marker", "AreaChart.Line"],
      sections: [
        { id: "overview", depth: 2, markdown: "# Area Chart\n\nFills under a series." },
        { id: "stacked", depth: 2, markdown: "## Stacked\n\nPuts one series on another, with a marker." },
      ],
    };
    const pages = buildIndex([areaChart, clock, chart]);
    expect(search(pages, query, 1).hits.map((hit) => hit.href)).toEqual([href]);
  });

  it("reads a page's name written as an identifier as its title, so the topic picks the section", () => {
    const buttonGroup: CatalogDocument = {
      ...page("/button-group", "Groups buttons."),
      title: "Button Group",
      sections: [
        { id: "overview", depth: 2, markdown: "# Button Group\n\nGroups buttons." },
        { id: "vertical", depth: 2, markdown: "## Vertical\n\nStacks the buttons in a column." },
        {
          id: "api-buttongroup-root",
          depth: 3,
          markdown: "### ButtonGroup.Root\n\n`ButtonGroup` lays buttons out horizontal or vertical.",
        },
      ],
    };
    expect(search(buildIndex([buttonGroup]), "ButtonGroup vertical", 1).hits.map((hit) => hit.href)).toEqual([
      "/button-group#vertical",
    ]);
  });

  it("cuts an excerpt to 300 characters around the word that matched", () => {
    const long: CatalogDocument = {
      href: "/long",
      title: "Long",
      group: "Components",
      description: "",
      keywords: [],
      sections: [
        {
          id: "overview",
          depth: 2,
          markdown: `# Long\n\n${"filler ".repeat(100)}needle ${"after ".repeat(100)}`,
        },
      ],
    };
    const [hit] = search(buildIndex([long]), "needle", 1).hits;
    const excerpt = hit?.excerpt ?? "";
    expect(excerpt.length).toBeLessThanOrEqual(300);
    expect(excerpt).toContain("needle");
  });

  it("keeps the match in the excerpt when it ends a long token with no space", () => {
    // A path of 102 characters, which the excerpt cannot open at a space before the match.
    const path = page("/path", `Starts here. ${"segment/".repeat(12)}needle ends.`);
    expect(search(buildIndex([path]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([
      `…${"segment/".repeat(10)}needle ends.`,
    ]);
  });

  it.each([
    { form: "an indented backtick fence", open: "   ```tsx", close: "   ```", newline: "\n" },
    { form: "a tilde fence", open: "~~~tsx", close: "~~~", newline: "\n" },
    {
      form: "a three-backtick fence shown inside a four-backtick one",
      open: "````markdown\n```tsx",
      close: "```\n````",
      newline: "\n",
    },
    { form: "a fence in CRLF text", open: "```tsx", close: "```", newline: "\r\n" },
  ])("ranks a prose mention above code in $form", ({ open, close, newline }) => {
    const markdown = `Shows a call.\n\n${open}\nneedle(); needle(); needle();\n${close}`;
    const code = page("/code", markdown.replaceAll("\n", newline));
    const prose = page("/prose", "Pass a needle to sew with, among other things a seam can hold.");
    expect(search(buildIndex([code, prose]), "needle", 2).hits.map((hit) => hit.href)).toEqual([
      "/prose#part-1",
      "/code#part-1",
    ]);
  });

  it("cuts the excerpt from the code when only the code holds the query", () => {
    const code = page("/code", "Shows a call.\n\n```tsx\nthreadNeedle();\n```");
    expect(search(buildIndex([code]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([
      "threadNeedle();",
    ]);
  });

  it.each([
    {
      inside: "onOpenChangeComplete",
      longer:
        "`onOpenChangeComplete` runs once an open change completes: after the open animation, the change ends.",
    },
    {
      inside: "menuOnOpenChange",
      longer:
        "`menuOnOpenChange` runs once an open change completes: after the open animation, the change ends.",
    },
  ])("matches an identifier whole, not inside $inside", ({ longer }) => {
    const menu = page(
      "/menu",
      longer,
      "`onOpenChange` runs when a press or a key asks the menu to open or close, before any animation starts."
    );
    expect(search(buildIndex([menu]), "onOpenChange", 1).hits.map((hit) => hit.href)).toEqual([
      "/menu#part-2",
    ]);
  });

  it("centers an identifier's excerpt on the identifier whole, not on a longer one before it", () => {
    const dialog = page(
      "/dialog",
      `Starts with \`onOpenChangeComplete\`. ${"filler ".repeat(80)}The exact prop is \`onOpenChange\`.`
    );
    expect(search(buildIndex([dialog]), "onOpenChange", 1).hits[0]?.excerpt).toContain(
      "The exact prop is `onOpenChange`."
    );
  });

  it("centers a partial identifier's excerpt on the identifier that starts with it", () => {
    const dialog = page(
      "/dialog",
      `Set \`defaultOpen\` to start open. ${"filler ".repeat(80)}Then \`onOpenChange\` runs.`
    );
    expect(search(buildIndex([dialog]), "onOpen", 1).hits[0]?.excerpt).toContain("Then `onOpenChange` runs.");
  });

  it.each([
    { body: "Ignores presses.", excerpt: "Ignores presses." },
    { body: "", excerpt: "Shows a needle." },
  ])("cuts a heading match's excerpt from the prose, else the description: $excerpt", ({ body, excerpt }) => {
    const headed: CatalogDocument = {
      href: "/headed",
      title: "Headed",
      group: "Components",
      description: "Shows a needle.",
      keywords: [],
      sections: [{ id: "needle", depth: 2, markdown: `## Needle\n\n${body}` }],
    };
    expect(search(buildIndex([headed]), "needle", 1).hits.map((hit) => hit.excerpt)).toEqual([excerpt]);
  });

  it.each([
    { query: "entries", text: "Each entry has a key." },
    { query: "boxes", text: "Draws a box." },
    { query: "selected", text: "Selecting a row." },
  ])("finds $query in $text through the shared stem", ({ query, text }) => {
    expect(search(buildIndex([page("/stem", text)]), query, 1).hits.map((hit) => hit.href)).toEqual([
      "/stem#part-1",
    ]);
  });
});
