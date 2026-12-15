import { describe, expect, it } from "vitest";

import type { Catalog, CatalogDocument, CatalogSection } from "@elmeragroup/docs-catalog";

import { catalogProblems, componentReexports } from "../scripts/lib/catalog.ts";
import type { DocsApiPart, DocsComponent } from "../src/lib/docs-model.ts";

const usage: CatalogSection = {
  id: "usage",
  depth: 2,
  markdown: [
    "## Usage",
    "",
    "Theme it as [Theming](/foundations/theming) says, and read [the part](/components/widget.md#api-widget).",
    "",
    "```tsx",
    "// A link in a code block is source, not a link: [x](/components/missing)",
    "```",
  ].join("\n"),
};

const widget: CatalogDocument = {
  href: "/components/widget",
  title: "Widget",
  group: "Components",
  kind: "reference",
  description: "A widget.",
  keywords: ["widget"],
  sections: [
    { id: "overview", depth: 2, markdown: "# Widget\n\nA widget." },
    usage,
    { id: "api-reference", depth: 2, markdown: "## API reference" },
    { id: "api-widget", depth: 3, markdown: "### Widget" },
  ],
  reexports: [],
};

const theming: CatalogDocument = {
  href: "/foundations/theming",
  title: "Theming",
  group: "Foundations",
  kind: "reference",
  description: "Themes.",
  keywords: ["/foundations/theming"],
  sections: [{ id: "overview", depth: 2, markdown: "# Theming\n\nThemes." }],
  reexports: [],
};

const valid: Catalog = { documents: [widget, theming], index: "# Fuse\n" };
/** The routes the site publishes, each of which the catalog must list. */
const ROUTES = ["/components/widget", "/foundations/theming"];
const SITE_FILES: ReadonlySet<string> = new Set(["/llms.txt"]);
/** The one prop row the widget's API reference renders. */
const PROP_ANCHORS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["/components/widget", new Set(["api-widget-isPending"])],
]);

/** The valid catalog with the widget's sections replaced. */
function withWidgetSections(sections: readonly CatalogSection[]): Catalog {
  return { ...valid, documents: [{ ...widget, sections }, theming] };
}

/** The valid catalog with one more widget section holding `markdown`. */
function withWidgetSection(markdown: string): Catalog {
  return withWidgetSections([...widget.sections, { id: "extra", depth: 3, markdown }]);
}

/** The valid catalog with a guidance page, `/patterns/waiting`, whose lead section holds `markdown`. */
function withGuidance(markdown: string): Catalog {
  const waiting: CatalogDocument = {
    ...theming,
    href: "/patterns/waiting",
    kind: "guidance",
    sections: [{ id: "overview", depth: 2, markdown: `# Waiting\n\n${markdown}` }],
  };
  return { ...valid, documents: [...valid.documents, waiting] };
}

/** The routes with the guidance page's. */
const GUIDANCE_ROUTES = [...ROUTES, "/patterns/waiting"];

describe("docs catalog checks", () => {
  it("accepts a catalog whose links resolve to a page, its `.md` endpoint or a section", () => {
    expect(catalogProblems(valid, ROUTES, SITE_FILES, PROP_ANCHORS)).toEqual([]);
  });

  it.each([
    {
      rule: "a published page with no sections",
      catalog: {
        ...valid,
        documents: [...valid.documents, { ...widget, href: "/components/gadget", sections: [] }],
      },
      components: [...ROUTES, "/components/gadget"],
      problems: ["the page /components/gadget has no sections"],
    },
    {
      rule: "a published route with no document",
      catalog: valid,
      components: [...ROUTES, "/patterns/gadget"],
      problems: ["the route /patterns/gadget is published, but no catalog document lists it"],
    },
    {
      rule: "a document no route publishes",
      catalog: {
        ...valid,
        documents: [...valid.documents, { ...theming, href: "/patterns/stray", kind: "guidance" as const }],
      },
      components: ROUTES,
      problems: ["the catalog lists /patterns/stray, but no route publishes it"],
    },
    {
      rule: "two documents with one href",
      catalog: { ...valid, documents: [...valid.documents, theming] },
      components: ROUTES,
      problems: ["two documents share the href /foundations/theming"],
    },
    {
      rule: "a repeated section id",
      catalog: withWidgetSections([...widget.sections, { ...usage, depth: 3 }]),
      components: ROUTES,
      problems: ['/components/widget repeats the section id "usage"'],
    },
    {
      rule: "a section over 50,000 characters",
      catalog: withWidgetSection("x".repeat(50_001)),
      components: ROUTES,
      problems: ["/components/widget#extra holds 50001 characters, over the 50000 a section may hold"],
    },
    {
      rule: "a link to no document",
      catalog: withWidgetSection("See [Gizmo](/components/gizmo.md)."),
      components: ROUTES,
      problems: ["/components/widget#extra links to /components/gizmo.md, which is no document"],
    },
    {
      rule: "a relative link to no document",
      catalog: withWidgetSection("See [Gizmo](./gizmo)."),
      components: ROUTES,
      problems: ["/components/widget#extra links to ./gizmo, which is no document"],
    },
    {
      rule: "a reference-style link to no document",
      catalog: withWidgetSection("See [Gizmo][gizmo].\n\n[gizmo]: /components/gizmo"),
      components: ROUTES,
      problems: ["/components/widget#extra links to /components/gizmo, which is no document"],
    },
    {
      rule: "a link to a path that is neither a document nor a site file",
      catalog: withWidgetSection("Read [the full index](/llms-full.txt)."),
      components: ROUTES,
      problems: ["/components/widget#extra links to /llms-full.txt, which is no document"],
    },
    {
      rule: "a `.md` link to a document without sections",
      catalog: {
        ...valid,
        documents: [
          {
            ...widget,
            sections: [
              ...widget.sections,
              { id: "extra", depth: 3 as const, markdown: "See [Theming](/foundations/theming.md)." },
            ],
          },
          { ...theming, sections: [] },
        ],
      },
      components: ROUTES,
      problems: [
        "the page /foundations/theming has no sections",
        "/components/widget#extra links to /foundations/theming.md, which is no markdown endpoint: /foundations/theming has no sections",
      ],
    },
    {
      rule: "a link to no section of a document",
      catalog: withWidgetSection("See [the props](/components/widget#api-gizmo)."),
      components: ROUTES,
      problems: [
        "/components/widget#extra links to /components/widget#api-gizmo, which names no section of /components/widget",
      ],
    },
    {
      rule: "a link to a misspelled prop of a part the document has",
      catalog: withWidgetSection("See [the prop](/components/widget#api-widget-isPendng)."),
      components: ROUTES,
      problems: [
        "/components/widget#extra links to /components/widget#api-widget-isPendng, which names no section of /components/widget",
      ],
    },
    {
      rule: "a re-export whose section is in no document",
      catalog: {
        ...valid,
        documents: [
          {
            ...theming,
            reexports: [
              { name: "Theme.Widget", href: "/components/widget", section: "api-widget" },
              { name: "Theme.Gizmo", href: "/components/widget", section: "api-gizmo" },
              { name: "Theme.Gadget", href: "/components/gadget", section: "api-gadget" },
            ],
          },
          widget,
        ],
      },
      components: ROUTES,
      problems: [
        "/foundations/theming re-exports Theme.Gizmo as /components/widget#api-gizmo, which names no section",
        "/foundations/theming re-exports Theme.Gadget as /components/gadget#api-gadget, which names no section",
      ],
    },
    {
      rule: "one name, case aside, that two re-exports send to different sections",
      catalog: {
        ...valid,
        documents: [
          {
            ...widget,
            reexports: [{ name: "Theme.Widget", href: "/components/widget", section: "api-widget" }],
          },
          {
            ...theming,
            reexports: [
              { name: "theme.widget", href: "/components/widget", section: "api-reference" },
              { name: "Theme.Widget", href: "/components/widget", section: "api-widget" },
            ],
          },
        ],
      },
      components: ROUTES,
      problems: [
        "/components/widget re-exports Theme.Widget as /components/widget#api-widget, and /foundations/theming re-exports theme.widget as /components/widget#api-reference",
      ],
    },
    {
      rule: "a guidance page's link to a prop row, which read_doc cannot resolve",
      catalog: {
        ...valid,
        documents: [
          ...valid.documents,
          {
            ...theming,
            href: "/patterns/waiting",
            kind: "guidance" as const,
            sections: [
              {
                id: "overview",
                depth: 2 as const,
                markdown: "# Waiting\n\nSet [`isPending`](/components/widget#api-widget-isPending).",
              },
            ],
          },
        ],
      },
      components: [...ROUTES, "/patterns/waiting"],
      problems: [
        "/patterns/waiting#overview links to /components/widget#api-widget-isPending, a prop row that read_doc cannot resolve; link its API part section and name the prop",
      ],
    },
    {
      rule: "a link to a prop anchor of no part of a document",
      catalog: withWidgetSection("See [the prop](/components/widget#api-gizmo-isPending)."),
      components: ROUTES,
      problems: [
        "/components/widget#extra links to /components/widget#api-gizmo-isPending, which names no section of /components/widget",
      ],
    },
    {
      rule: "a link copied from the browser to no document",
      catalog: withWidgetSection("See [Gizmo](https://fuse.elmeragroup.no/components/gizmo)."),
      components: ROUTES,
      problems: [
        "/components/widget#extra links to https://fuse.elmeragroup.no/components/gizmo, which is no document",
      ],
    },
    {
      rule: "a guidance page's link copied from the browser to a prop row",
      catalog: withGuidance(
        "Set [`isPending`](https://fuse.elmeragroup.no/components/widget#api-widget-isPending)."
      ),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview links to https://fuse.elmeragroup.no/components/widget#api-widget-isPending, a prop row that read_doc cannot resolve; link its API part section and name the prop",
      ],
    },
    {
      // Oracle: GitHub's autolink literal, which the markdown twin's reader turns into a link.
      rule: "a guidance page's bare prop-row URL in prose",
      catalog: withGuidance("Set https://fuse.elmeragroup.no/components/widget#api-widget-isPending first."),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview links to https://fuse.elmeragroup.no/components/widget#api-widget-isPending, a prop row that read_doc cannot resolve; link its API part section and name the prop",
      ],
    },
    {
      rule: "a guidance page's bare prop-row URL in a table cell",
      catalog: withGuidance(
        "| Prop | Where |\n| --- | --- |\n| isPending | https://fuse.elmeragroup.no/components/widget#api-widget-isPending |"
      ),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview links to https://fuse.elmeragroup.no/components/widget#api-widget-isPending, a prop row that read_doc cannot resolve; link its API part section and name the prop",
      ],
    },
    {
      rule: "a guidance prop linked to Usage instead of its part",
      catalog: withGuidance("Set [`readOnly`](/components/widget#usage)."),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview links to /components/widget#usage, which must name the API part for readOnly",
      ],
    },
    {
      rule: "bare props in guidance prose and table cells",
      catalog: withGuidance('Set `readOnly`.\n\n| Option |\n| --- |\n| `filter="numeric"` |'),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview must link readOnly to its API part",
        "/patterns/waiting#overview must link filter to its API part",
      ],
    },
    {
      rule: "a guidance page's link to a part whose text names a prop the part does not have",
      catalog: withGuidance("Set [`isPendng`](/components/widget#api-widget)."),
      components: GUIDANCE_ROUTES,
      problems: [
        "/patterns/waiting#overview links to /components/widget#api-widget, whose text names the prop isPendng, which api-widget renders no row for",
      ],
    },
  ])("rejects $rule", ({ catalog, components, problems }) => {
    expect(catalogProblems(catalog, components, SITE_FILES, PROP_ANCHORS)).toEqual(problems);
  });

  it.each([
    { link: "a link inside inline code", markdown: "Write `[Gizmo](/components/gizmo)` as text." },
    {
      link: "a link inside a fenced block",
      markdown: "```md\n[Gizmo](/components/gizmo)\n```",
    },
    {
      link: "a link with a query and a fragment",
      markdown: "See [the part](/components/widget.md?plain=1#api-widget) and [Usage](?tab=code#usage).",
    },
    { link: "a link to another origin", markdown: "See [Base UI](https://base-ui.com/react/overview)." },
    { link: "a link to a site file under public", markdown: "Read [the index](/llms.txt)." },
    {
      link: "a link to a prop row of a part the document has, which the API reference anchors",
      markdown: "Set [isPending](/components/widget#api-widget-isPending) while it saves.",
    },
  ])("accepts $link", ({ markdown }) => {
    expect(catalogProblems(withWidgetSection(markdown), ROUTES, SITE_FILES, PROP_ANCHORS)).toEqual([]);
  });

  it.each([
    {
      link: "a prop assignment beside values, native attributes, qualified options and a fence",
      markdown:
        'Use [`isPending={true}`](/components/widget#api-widget), `"small"`, `aria-busy` and `options.type`.\n\n```tsx\nreadOnly\n```',
    },
    {
      link: "a link to a part whose text names a prop the part renders a row for",
      markdown: "Set [`isPending`](/components/widget#api-widget) while it saves.",
    },
    {
      link: "a link copied from the browser to a part",
      markdown: "Set [`isPending`](https://fuse.elmeragroup.no/components/widget#api-widget) while it saves.",
    },
  ])("accepts on a guidance page $link", ({ markdown }) => {
    expect(catalogProblems(withGuidance(markdown), GUIDANCE_ROUTES, SITE_FILES, PROP_ANCHORS)).toEqual([]);
  });

  it("accepts a section of exactly 50,000 characters", () => {
    expect(catalogProblems(withWidgetSection("x".repeat(50_000)), ROUTES, SITE_FILES, PROP_ANCHORS)).toEqual(
      []
    );
  });
});

describe("component re-exports", () => {
  // Unit under test: the section each alias part resolves to. Oracle: hand-written hrefs for a
  // hand-built owner page whose parts the generation pass has already linked.
  const part = (name: string): DocsApiPart => ({
    name,
    rsc: "client",
    sourcePath: "packages/fuse/src/components/chart/chart.tsx",
    forwardedFrom: [],
    forwardedCount: 0,
    props: [],
  });
  const page = (slug: string, fields: Partial<DocsComponent>): DocsComponent => ({
    slug,
    title: slug,
    lede: "",
    apis: [{ slug, entry: "@elmeragroup/fuse/chart" }],
    sourcePath: "packages/fuse/src/components/chart/index.ts",
    sourceUrl: "https://example.invalid/index.ts",
    markdownUrl: `/components/${slug}.md`,
    sections: [],
    usage: "",
    composition: null,
    demos: [],
    parts: [],
    tokens: [],
    ...fields,
  });
  const pie = page("pie-chart", { parts: [part("PieChart.Tooltip")] });
  const chart = page("chart", {
    parts: [
      part("Chart.Marker"),
      { ...part("Chart.Tooltip"), sameAs: { slug: "pie-chart", name: "PieChart.Tooltip" } },
    ],
  });
  const area = page("area-chart", {
    alias: { slug: "chart", name: "AreaChart", owner: "Chart" },
    aliasParts: ["AreaChart.Marker", "AreaChart.Forecast", "AreaChart.Tooltip"],
  });

  it("resolves each alias part to the owner's part, or to the page the owner's part repeats", () => {
    expect(componentReexports(area, [pie, chart, area])).toEqual([
      { name: "AreaChart.Marker", href: "/components/chart", section: "api-chart-marker" },
      { name: "AreaChart.Tooltip", href: "/components/pie-chart", section: "api-piechart-tooltip" },
    ]);
  });

  it("gives a page that is no alias no re-exports", () => {
    expect(componentReexports(chart, [pie, chart, area])).toEqual([]);
  });
});
