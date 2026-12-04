import { describe, expect, it } from "vitest";

import { COMPONENT_PAGES } from "../src/generated/component-pages";
import { COMPONENT_NAV, NAV_GROUPS } from "../src/lib/nav";
import { HOME_PAGE, STATIC_PAGES } from "../src/lib/pages";
import { USAGE_PAGES } from "../src/lib/usage-pages";
import { STUDIO_PAGES } from "../src/studio/registration";
import { COMPONENT_INVENTORY, USAGE_INVENTORY } from "./component-inventory";
import { fetchOk, fetchText } from "./docs-server";

/** The chart entry's pages, reviewed by hand: the Charts group, in its alphabetical order. */
const CHARTS = [
  "Area Chart",
  "Bar Chart",
  "Chart",
  "Clock Chart",
  "Gauge Chart",
  "Line Chart",
  "Live Line Chart",
  "Pie Chart",
  "Radar Chart",
  "Radial Chart",
  "Scatter Chart",
  "Sparkline",
];

describe("SideNav inventory", () => {
  it("carries exactly the six groups, in order, with the reviewed Overview, Handbook and Patterns pages", () => {
    expect(NAV_GROUPS.map((group) => group.label)).toEqual([
      "Overview",
      "Handbook",
      "Patterns",
      "Components",
      "Charts",
      "Blocks",
    ]);
    expect(NAV_GROUPS[0]?.items.map((item) => item.label)).toEqual([
      "Quick start",
      "Accessibility",
      "Releases",
      "About",
      "Design resources",
    ]);
    expect(NAV_GROUPS[1]?.items.map((item) => item.label)).toEqual([
      "Theming",
      "Density",
      "Theme matrix",
      "Tokens",
      "Palettes & contrast",
      "Brands & segments",
      "Fonts",
      "Icons",
      "Localization",
      "llms.txt",
    ]);
    expect(NAV_GROUPS[2]?.items.map((item) => item.label)).toEqual([
      "Patterns",
      "Forms",
      "Feedback",
      "Loading",
      "Empty and error states",
      "Destructive actions",
      "Data display",
      "App shell and navigation",
      "Sign-in and signing",
    ]);
  });

  it("generates the Components group from the reviewed titles, flat and alphabetical", () => {
    // Unit under test: the nav labels and their order. Oracle: the reviewed inventory
    // titles in the order the fixture lists them, which is alphabetical.
    expect(COMPONENT_NAV.map((item) => item.label)).toEqual(
      [...COMPONENT_INVENTORY.values()].map((entry) => entry.title)
    );
    const components = NAV_GROUPS[3]?.items.map((item) => item.label);
    expect(components).toEqual(
      COMPONENT_NAV.map((item) => item.label).filter((label) => !CHARTS.includes(label))
    );
  });

  it("lists the chart entry's pages under Charts, alphabetical", () => {
    expect(NAV_GROUPS[4]?.items.map((item) => item.label)).toEqual(CHARTS);
  });

  it("lists the app shell as the one block, after Charts", () => {
    expect(NAV_GROUPS[5]?.items).toEqual([{ href: "/blocks/app-shell", label: "App shell" }]);
  });

  it("serves the block page, with the SideNav marking it as the current page", async () => {
    const html = await fetchText("/blocks/app-shell");
    const links = html.match(/<a [^>]*href="\/blocks\/app-shell"[^>]*>/gu) ?? [];
    expect(links.filter((link) => link.includes('aria-current="page"'))).toHaveLength(1);
  });

  it("marks the current page with aria-current, so it renders as the soft pill", async () => {
    const html = await fetchText("/handbook/tokens");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-active="true"');
  });
});

/** The opening tags of every link in `html`, each as one string. */
function links(html: string): string[] {
  return html.match(/<a [^>]*>/gu) ?? [];
}

/** The value of `attribute` on one opening tag, or `undefined` when the tag has none. */
function attribute(tag: string, name: string): string | undefined {
  return new RegExp(` ${name}="([^"]*)"`, "u").exec(tag)?.[1];
}

/** The "Usage | Code" strip of a page: each link's href and its aria-current, or none. */
function viewTabs(html: string): { href?: string; current?: string }[] | undefined {
  const strip = /<nav [^>]*aria-label="Page views"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1];
  return strip === undefined
    ? undefined
    : links(strip).map((tag) => ({ href: attribute(tag, "href"), current: attribute(tag, "aria-current") }));
}

// Units under test: the Usage manifest, the tab strip on both pages and the SideNav's marking.
// Oracle: the reviewed inventory's `usage` flags and the route scheme `/components/<slug>/usage`.
describe("Usage tabs", () => {
  it("gives exactly the reviewed components a Usage page", () => {
    expect(USAGE_PAGES.map((page) => page.slug).toSorted()).toEqual(USAGE_INVENTORY.toSorted());
  });

  it.for(USAGE_INVENTORY)(
    "serves %s's Usage and Code pages, each marking itself in the strip",
    async (slug) => {
      const code = `/components/${slug}`;
      const usage = `${code}/usage`;
      const usageHtml = await fetchText(usage);
      expect(viewTabs(usageHtml)).toEqual([
        { href: usage, current: "page" },
        { href: code, current: undefined },
      ]);
      const codeHtml = await fetchText(code);
      expect(viewTabs(codeHtml)).toEqual([
        { href: usage, current: undefined },
        { href: code, current: "page" },
      ]);
      // The SideNav lists the component once, at its Code address, and marks it on both tabs: as
      // the current page on Code and as the current item on Usage.
      const navItem = (html: string): string[] =>
        links(html).filter((tag) => attribute(tag, "href") === code && tag.includes("data-active"));
      expect(navItem(codeHtml).map((tag) => attribute(tag, "aria-current"))).toEqual(["page"]);
      expect(navItem(usageHtml).map((tag) => attribute(tag, "aria-current"))).toEqual(["true"]);
      expect(
        links(usageHtml).filter((tag) => attribute(tag, "href") === usage && tag.includes("data-active"))
      ).toEqual([]);
    }
  );

  it("leaves a component page with no Usage tab without a strip", async () => {
    // Accordion is reviewed without a Usage page; every component page takes the same layout.
    expect(USAGE_INVENTORY).not.toContain("accordion");
    expect(viewTabs(await fetchText("/components/accordion"))).toBeUndefined();
  });
});

describe("llms.txt", () => {
  it("is served as plain text from the site root, indexing every nav destination and the home page, each with a description and component markdown links", async () => {
    const { response, text } = await fetchOk("/llms.txt");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(text).toContain(`](${HOME_PAGE.href}): ${HOME_PAGE.description}`);
    for (const page of STATIC_PAGES) {
      expect(text, page.href).toContain(`[${page.label}](${page.href}): ${page.description}`);
    }
    expect(text).toContain("## Studio");
    expect(text).toContain("## Blocks");
    for (const page of STUDIO_PAGES) {
      expect(text, page.href).toContain(`[${page.title}](${page.href}): ${page.description}`);
    }
    for (const component of COMPONENT_PAGES) {
      expect(text, component.slug).toContain(`[${component.title}](/components/${component.slug}):`);
      // Each component's index row links its markdown endpoint.
      expect(text).toContain(`Markdown: ${component.markdownUrl}`);
    }
    // A reviewed component with a Usage tab links it from the same row.
    for (const slug of USAGE_INVENTORY) {
      const row = text
        .split("\n")
        .find((line) => line.startsWith(`- [${COMPONENT_INVENTORY.get(slug)?.title}](/components/${slug}):`));
      expect(row, slug).toContain(`Usage: /components/${slug}/usage`);
    }
    expect(text.match(/ Usage: \/components\//gu)?.length).toBe(USAGE_INVENTORY.length);
  });

  it("indexes exactly the two theme data endpoints under Data", async () => {
    // Oracle: the reviewed endpoint list, written here by hand rather than read from the list the
    // index renders from. The endpoints' own payloads are covered by theme-catalog.server.test.ts.
    const { text } = await fetchOk("/llms.txt");
    const start = text.indexOf("## Data\n");
    expect(start).toBeGreaterThan(-1);
    const next = text.indexOf("\n## ", start + 1);
    const data = text.slice(start, next === -1 ? undefined : next);
    const rows = data.split("\n").filter((line) => line.startsWith("- "));
    expect(rows.map((row) => /^- \[[^\]]+\]\(([^)]+)\): \S/u.exec(row)?.[1])).toEqual([
      "/api/themes",
      "/api/themes/figma",
    ]);
  });
});

describe("markdown endpoints", () => {
  // Every endpoint takes the same Next static-file path, and generated-output checks each
  // file's content on disk, so one endpoint proves the serving.
  it("serves the View-as-Markdown target /components/button.md", async () => {
    const markdown = await fetchText("/components/button.md");
    expect(markdown.startsWith("# ")).toBe(true);
    expect(markdown).toContain("## API reference");
  });

  it("advertises the markdown twin in the page head, so a reader of <head> alone finds it", async () => {
    const html = await fetchText("/components/button");
    const head = html.slice(html.indexOf("<head"), html.indexOf("</head>"));
    expect(head).not.toBe("");
    const link = (head.match(/<link [^>]*type="text\/markdown"[^>]*>/gu) ?? [])[0];
    expect(link).toBeDefined();
    expect(link).toContain('rel="alternate"');
    // Next resolves the href against the site origin, so only its path is fixed.
    const href = link?.match(/href="([^"]+)"/u)?.[1] ?? "";
    expect(new URL(href, "https://fuse.invalid").pathname).toBe("/components/button.md");
  });
});
