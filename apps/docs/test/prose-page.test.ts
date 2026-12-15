import * as Result from "effect/Result";
import { fromMarkdown } from "mdast-util-from-markdown";
import { describe, expect, it } from "vitest";

import {
  brandTableMarkdown,
  colorTokenTableMarkdown,
  paletteInspectorPrint,
} from "../scripts/lib/page-data-markdown.ts";
import { proseSections } from "../scripts/lib/prose-page.ts";
import type { ProsePageInput, SectionAddition } from "../scripts/lib/prose-page.ts";
import type { PaletteBrandTheme, PaletteCatalog, PaletteScheme } from "../src/lib/palettes.ts";

const PAGE = { href: "/handbook/widgets", label: "Widgets", description: "How widgets work." };

/** A prose page with every construct the reader handles, in the shape the four converted pages use. */
const SOURCE = [
  'import { DocsPage, pageMetadata } from "../../../../components/docs-page";',
  "import {",
  "  WidgetCount,",
  '} from "../../../../components/page-data";',
  "",
  'export const metadata = pageMetadata("/handbook/widgets");',
  "",
  '<DocsPage href="/handbook/widgets">',
  "",
  "Before any heading.",
  "",
  '<h2 id="setup">Set up `widgets`</h2>',
  "",
  "There are <WidgetCount /> widgets.",
  "",
  "{/* prettier-ignore */}",
  "```tsx",
  '<h2 id="not-a-heading">Source</h2>',
  "<Demo>",
  "```",
  "",
  '<h3 id="setup-detail">Detail</h3>',
  "",
  "See [Theming](/foundations/theming#three-axes).",
  "",
  "<Demo",
  '  page="/handbook/widgets"',
  '  id="widget-demo"',
  '  title="A widget"',
  '  file="widget-demo.tsx">',
  "  <WidgetDemo />",
  "</Demo>",
  "",
  "Under the demo.",
  "",
  "<WidgetFiles />",
  "",
  '<h2 id="last">Last</h2>',
  "",
  "<WidgetTable />",
  "",
  "</DocsPage>",
  "",
].join("\n");

const input: ProsePageInput = {
  source: SOURCE,
  page: PAGE,
  label: "widgets/page.mdx",
  leadLine: null,
  readDemo: ({ route, file }) =>
    route === "handbook/widgets" && file === "widget-demo.tsx"
      ? { sourcePath: "demos/widget-demo.tsx", source: "export const A = 1;" }
      : null,
  dataElements: new Map([
    ["WidgetCount", () => "3"],
    ["WidgetTable", () => "| A |\n| --- |\n| 1 |"],
  ]),
  sectionElements: new Map([
    [
      "WidgetFiles",
      () => ({
        _tag: "Opens",
        sections: [
          { id: "files", depth: 2, markdown: "## Files\n\nOne file." },
          { id: "widget-ts", depth: 3, markdown: "### widget.ts" },
        ],
      }),
    ],
    [
      "WidgetDetail",
      () => ({ _tag: "Opens", sections: [{ id: "detail", depth: 3, markdown: "### Detail" }] }),
    ],
  ]),
};

describe("prose page sections", () => {
  it("splits at anchored headings and demos, in page order, with the page's own ids", () => {
    // Unit under test: proseSections. Oracle: the hand-written page above, whose anchored
    // headings and demo name these ids, and the markdown each section must print.
    const sections = Result.getOrThrow(proseSections(input));

    expect(sections.map(({ id, depth }) => ({ id, depth }))).toEqual([
      { id: "overview", depth: 2 },
      { id: "setup", depth: 2 },
      { id: "setup-detail", depth: 3 },
      { id: "widget-demo", depth: 2 },
      { id: "files", depth: 2 },
      { id: "widget-ts", depth: 3 },
      { id: "last", depth: 2 },
    ]);
    expect(sections.map(({ markdown }) => markdown)).toEqual([
      "# Widgets\n\nHow widgets work.\n\nBefore any heading.",
      [
        "## Set up `widgets`",
        "",
        "There are 3 widgets.",
        "",
        "```tsx",
        '<h2 id="not-a-heading">Source</h2>',
        "<Demo>",
        "```",
      ].join("\n"),
      "### Detail\n\nSee [Theming](/foundations/theming#three-axes).",
      [
        "## A widget",
        "",
        "Source: `demos/widget-demo.tsx`",
        "",
        "```tsx",
        "export const A = 1;",
        "```",
        "",
        "Under the demo.",
      ].join("\n"),
      "## Files\n\nOne file.",
      "### widget.ts",
      "## Last\n\n| A |\n| --- |\n| 1 |",
    ]);
  });

  it.each([
    {
      rule: "an element with no markdown",
      body: "<Gadget />",
      problem: "line 2 renders <Gadget />, which has no markdown",
    },
    {
      rule: "an element the reader does not know",
      body: "<Callout>Read this.</Callout>",
      problem: "line 2 holds an element the markdown cannot print: <Callout>",
    },
    {
      rule: "an MDX expression",
      body: "There are {count} widgets.",
      problem: "line 2 holds an expression the markdown cannot print",
    },
    {
      rule: "a markdown heading, whose id the page would slug from its title",
      body: "## Set up",
      problem: 'line 2 is a markdown heading; write it as <h2 id="…"> or <h3 id="…">',
    },
    {
      rule: "a heading title ending in ` #`, which markdown reads as a closing sequence",
      body: '<h2 id="install">Install #</h2>',
      problem:
        'line 2 opens the section "install", whose markdown differs from the page at heading > the 1st node: the page shows text "Install #", the markdown parses to text "Install"',
    },
    {
      rule: "a third-level heading before any second-level one",
      body: '<h3 id="early">Early</h3>',
      problem: "line 2 opens an <h3> before any <h2>",
    },
    {
      rule: "a level-3 demo before any second-level heading, whose <h3> the site renders under the title",
      body: '<Demo page="/handbook/widgets" id="d" title="D" level={3} file="widget-demo.tsx" />',
      problem: "line 2 opens an <h3> before any <h2>",
    },
    {
      rule: "a paragraph indented four spaces, which markdown reads as code and MDX as prose",
      body: "    Indented text.",
      problem:
        'line 2 opens the section "overview", whose markdown differs from the page at the 3rd node: the page shows paragraph, the markdown parses to code',
    },
    {
      rule: "a list item's paragraph indented six spaces, which markdown reads as code inside the item",
      body: "- First\n\n      Still the first item.",
      problem:
        'line 2 opens the section "overview", whose markdown differs from the page at list > listItem > the 2nd node: the page shows paragraph, the markdown parses to code',
    },
    {
      rule: 'a <Demo> whose level is the string "3", which the demo frame renders as an h2',
      body: '<Demo page="/handbook/widgets" id="d" title="D" level="3" file="widget-demo.tsx" />',
      problem: 'line 2 gives the <Demo> "d" a level other than level={2} or level={3}',
    },
    {
      rule: "a <Demo> that names another page, whose demos folder the reader would not look in",
      body: '<Demo page="/handbook/gadgets" id="d" title="D" file="widget-demo.tsx" />',
      problem: 'line 2 names a <Demo> page "/handbook/gadgets" on the /handbook/widgets page',
    },
    {
      rule: "a reference-style link, whose definition another section may hold",
      body: "See [Theming][theming].\n\n[theming]: /foundations/theming",
      problem: "line 2 is a reference-style link; write the link inline",
    },
    {
      rule: "prose after a section element, which would land in the element's last section",
      body: "<WidgetFiles />\n\nStray prose.",
      problem: "line 4 follows <WidgetFiles>, which only an anchored heading or a <Demo> may follow",
    },
    {
      rule: "a section element inside a demo, which would print none of its sections",
      body: '<Demo page="/handbook/widgets" id="d" title="D" file="widget-demo.tsx">\n\n<WidgetFiles />\n\n</Demo>',
      problem: "line 4 renders <WidgetFiles /> inside a <Demo>, which prints none of its sections",
    },
    {
      rule: "a section element that wraps content, which it would not print",
      body: "<WidgetFiles>\n\nInside.\n\n</WidgetFiles>",
      problem: "line 2 wraps content in <WidgetFiles>, which prints its own",
    },
    {
      rule: "an attribute on a section element, which its printer ignores",
      body: '<WidgetFiles title="Example" />',
      problem: "line 2 gives <WidgetFiles> an attribute; remove it, since a section element takes none",
    },
    {
      rule: "a section element whose first section is third-level, which the section before would take in",
      body: "<WidgetDetail />",
      problem: "line 2 renders <WidgetDetail />, whose sections do not open at the second level",
    },
    {
      rule: "a link definition, which a section read alone loses",
      body: "[theming]: /foundations/theming",
      problem: "line 2 is a link definition; write the link inline",
    },
  ])("fails a page with $rule, so the endpoint never drops what the page renders", ({ body, problem }) => {
    const result = proseSections({
      ...input,
      source: `<DocsPage href="/handbook/widgets">\n${body}\n</DocsPage>\n`,
    });

    expect(Result.isFailure(result) ? result.failure.message : "no problem").toContain(
      `widgets/page.mdx: ${problem}`
    );
  });
});

describe("a guidance page's own markdown", () => {
  it("skips the frontmatter and prints a GitHub table as written, under the line numbers of the file", () => {
    // Unit under test: proseSections. Oracle: the page below, whose frontmatter must not reach the
    // twin, whose table the twin prints as the author wrote it, and whose stray prose sits on line 13.
    const frontmatter = ["---", "title: Widgets", "description: How widgets work.", "---", ""];
    const page = (body: string): string =>
      [...frontmatter, '<DocsPage href="/handbook/widgets">', "", body, "", "</DocsPage>", ""].join("\n");
    const table = ["| Moment | Owner |", "| --- | --- |", "| Someone submits | `Fuse` |"].join("\n");
    const sections = Result.getOrThrow(
      proseSections({ ...input, source: page(`<h2 id="behavior">Behavior</h2>\n\n${table}`) })
    );

    expect(sections.map(({ markdown }) => markdown)).toEqual([
      "# Widgets\n\nHow widgets work.",
      `## Behavior\n\n${table}`,
    ]);
    const failed = proseSections({ ...input, source: page("<WidgetFiles />\n\nStray prose.") });
    expect(Result.isFailure(failed) ? failed.failure.message : "no problem").toContain(
      "widgets/page.mdx: line 10 follows <WidgetFiles>"
    );
    // An editor may save the page with a byte-order mark before its frontmatter.
    const marked = proseSections({
      ...input,
      source: `﻿${page(`<h2 id="behavior">Behavior</h2>\n\n${table}`)}`,
    });
    expect(Result.getOrThrow(marked).map(({ markdown }) => markdown)).toEqual([
      "# Widgets\n\nHow widgets work.",
      `## Behavior\n\n${table}`,
    ]);
    // Or with CRLF line breaks, which the MDX compiler accepts.
    const crlf = proseSections({
      ...input,
      source: page(`<h2 id="behavior">Behavior</h2>\n\n${table}`).replaceAll("\n", "\r\n"),
    });
    expect(Result.getOrThrow(crlf).map(({ markdown }) => markdown)).toEqual([
      "# Widgets\n\nHow widgets work.",
      `## Behavior\n\n${table}`,
    ]);
  });

  it("prints the lead line after the lede, as a Guidelines page links its component's Code twin", () => {
    // Oracle: the lead section written out by hand, title, lede, then the line.
    const source =
      '<DocsPage href="/handbook/widgets">\n\n<h2 id="behavior">Behavior</h2>\n\nText.\n\n</DocsPage>\n';
    const [lead] = Result.getOrThrow(
      proseSections({ ...input, source, leadLine: "Code: [Widget](/components/widget.md)" })
    );
    expect(lead?.markdown).toBe("# Widgets\n\nHow widgets work.\n\nCode: [Widget](/components/widget.md)");
  });
});

describe("a section element that opens sections", () => {
  it("lets a third-level heading follow it at the top of a page, after the sections it opened", () => {
    // Unit under test: proseSections. Oracle: the page below, whose element opens Files with one
    // third-level section, so the heading after it is the next third-level section under Files.
    const sections = Result.getOrThrow(
      proseSections({
        ...input,
        source:
          '<DocsPage href="/handbook/widgets">\n\n<WidgetFiles />\n\n<h3 id="after">After</h3>\n\nText.\n\n</DocsPage>\n',
      })
    );

    expect(sections.map(({ id, depth }) => ({ id, depth }))).toEqual([
      { id: "overview", depth: 2 },
      { id: "files", depth: 2 },
      { id: "widget-ts", depth: 3 },
      { id: "after", depth: 3 },
    ]);
  });
});

describe("section elements that add to later sections", () => {
  /** A page whose inspector stands in the lead and prints its table under Set up. */
  const inspectorPage = (body: string, sections: ReadonlyMap<string, SectionAddition>): ProsePageInput => ({
    ...input,
    source: `<DocsPage href="/handbook/widgets">\n\n${body}\n\n</DocsPage>\n`,
    sectionElements: new Map([
      ["WidgetInspector", () => ({ _tag: "Adds", inPlace: "The tables print below.", sections })],
    ]),
  });
  const table = { markdown: "| A |\n| --- |\n| 1 |", subsections: [] };
  const themes = { id: "setup-themes", depth: 3, markdown: "### Themes\n\nTwo themes." } as const;

  it("prints an element in its place, at the end of the section it names, and its sections after that one", () => {
    // Unit under test: proseSections. Oracle: the hand-written sections below. The element's table
    // ends Set up, after the page's own prose, and its section follows Set up, before Last.
    const sections = Result.getOrThrow(
      proseSections(
        inspectorPage(
          [
            "Lead.",
            "",
            "<WidgetInspector />",
            "",
            '<h2 id="setup">Set up</h2>',
            "",
            "Setup prose.",
            "",
            '<h2 id="last">Last</h2>',
            "",
            "Last prose.",
          ].join("\n"),
          new Map([["setup", { ...table, subsections: [themes] }]])
        )
      )
    );

    expect(sections).toEqual([
      {
        id: "overview",
        depth: 2,
        markdown: "# Widgets\n\nHow widgets work.\n\nLead.\n\nThe tables print below.",
      },
      { id: "setup", depth: 2, markdown: "## Set up\n\nSetup prose.\n\n| A |\n| --- |\n| 1 |" },
      themes,
      { id: "last", depth: 2, markdown: "## Last\n\nLast prose." },
    ]);
  });

  it.each([
    {
      rule: "prints into a section no later heading opens",
      body: '<h2 id="setup">Set up</h2>\n\n<WidgetInspector />',
      sections: new Map([["setup", table]]),
      problem: 'renders <WidgetInspector />, which prints into a section "setup" that no later heading opens',
    },
    {
      rule: "stands inside a line, where its later sections have no place",
      body: 'Here is <WidgetInspector />.\n\n<h2 id="setup">Set up</h2>',
      sections: new Map([["setup", table]]),
      problem: "renders <WidgetInspector /> inside a line; a section element takes a line of its own",
    },
    {
      rule: "takes an attribute its printer ignores, so the page could change while its markdown stays",
      body: '<WidgetInspector scheme="dark" />\n\n<h2 id="setup">Set up</h2>',
      sections: new Map([["setup", table]]),
      problem: "gives <WidgetInspector> an attribute; remove it, since a section element takes none",
    },
    {
      rule: "prints sections after a section that holds an <h3>, which would land above that <h3>'s own",
      body: '<WidgetInspector />\n\n<h2 id="setup">Set up</h2>\n\n<h3 id="detail">Detail</h3>',
      sections: new Map([["setup", { ...table, subsections: [themes] }]]),
      problem:
        'renders <WidgetInspector />, which prints sections after "setup", a section that holds an <h3>',
    },
  ])("fails a section element that $rule", ({ body, sections, problem }) => {
    const result = proseSections(inspectorPage(body, sections));

    expect(Result.isFailure(result) ? result.failure.message : "no problem").toContain(problem);
  });
});

describe("prose page title and lede", () => {
  it.each([
    {
      field: "a title ending in ` #`, which markdown reads as a closing sequence",
      page: { ...PAGE, label: "Widgets #" },
      difference:
        'heading > the 1st node: the page shows text "Widgets #", the markdown parses to text "Widgets"',
    },
    {
      field: "a lede holding `*`, which markdown reads as emphasis",
      page: { ...PAGE, description: "How *widgets* work." },
      difference:
        'paragraph > the 1st node: the page shows text "How *widgets* work.", the markdown parses to text "How "',
    },
  ])("fails a page with $field, because <DocsPage> renders it as plain text", ({ page, difference }) => {
    // Unit under test: proseSections. Oracle: <DocsPage>, which renders the manifest's label and
    // description as literal text, so the lead section must parse to exactly that text.
    const result = proseSections({ ...input, page });

    expect(Result.isFailure(result) ? result.failure.message : "no problem").toContain(
      `widgets/page.mdx: line 10 opens the section "overview", whose markdown differs from the page at ${difference}`
    );
  });
});

describe("prose page MDX reading", () => {
  /** The sections of a page whose `<DocsPage>` holds this body, or the reader's problem. */
  const read = (body: string) =>
    proseSections({ ...input, source: `<DocsPage href="/handbook/widgets">\n\n${body}\n\n</DocsPage>\n` });

  it.each([
    {
      construct: "an element named inside a code span, which MDX renders as literal code",
      body: '<h2 id="count">Count</h2>\n\nWrite `<WidgetCount />` to print the count.',
      markdown: "## Count\n\nWrite `<WidgetCount />` to print the count.",
    },
    {
      construct: "a heading element inside a longer fence, which is code",
      body: [
        '<h2 id="example">Example</h2>',
        "",
        "````mdx",
        "```mdx",
        '<h2 id="inner">Inner</h2>',
        "```",
        "````",
      ].join("\n"),
      markdown: ["## Example", "", "````mdx", "```mdx", '<h2 id="inner">Inner</h2>', "```", "````"].join(
        "\n"
      ),
    },
    {
      construct: "blank lines inside a fence, which the fence keeps",
      body: ['<h2 id="gaps">Gaps</h2>', "", "```ts", "const a = 1;", "", "", "", "const b = 2;", "```"].join(
        "\n"
      ),
      markdown: ["## Gaps", "", "```ts", "const a = 1;", "", "", "", "const b = 2;", "```"].join("\n"),
    },
    {
      construct: "an indented list, whose items stay siblings",
      body: ['<h2 id="steps">Steps</h2>', "", "  - First", "  - Second"].join("\n"),
      markdown: ["## Steps", "", "  - First", "  - Second"].join("\n"),
    },
    {
      construct: "an indented fence, whose code keeps the same indentation as its fence",
      body: ['<h2 id="code">Code</h2>', "", "  ```ts", "  const a = 1;", "  ```"].join("\n"),
      markdown: ["## Code", "", "  ```ts", "  const a = 1;", "  ```"].join("\n"),
    },
  ])("copies $construct unchanged", ({ body, markdown }) => {
    // Unit under test: proseSections. Oracle: CommonMark and MDX, under which this source is
    // plain code, so the section prints it byte for byte.
    expect(Result.getOrThrow(read(body)).at(-1)?.markdown).toBe(markdown);
  });

  it("keeps two lists that an MDX comment separates apart in the markdown", () => {
    // Unit under test: proseSections. Oracle: CommonMark, which reads the section as two lists of
    // one item each only when something other than blank lines stands between them, as the
    // comment does in MDX.
    const markdown = Result.getOrThrow(
      read(['<h2 id="lists">Lists</h2>', "", "- One", "", "{/* split */}", "", "- Two"].join("\n"))
    ).at(-1)?.markdown;
    const lists = fromMarkdown(markdown ?? "").children.filter((node) => node.type === "list");

    expect(lists.map((list) => list.children.length)).toEqual([1, 1]);
  });

  it("fails a heading that holds an expression, which the markdown cannot print", () => {
    const result = read('<h2 id="total">There are {count} widgets</h2>');

    expect(Result.isFailure(result) ? result.failure.message : "no problem").toContain(
      "widgets/page.mdx: line 3 holds an expression the markdown cannot print"
    );
  });
});

describe("library-data tables", () => {
  it("prints the brands table as markdown with the page's columns", () => {
    // Unit under test: brandTableMarkdown. Oracle: these hand-written rows and the table they make,
    // with a pipe in a name escaped so it cannot end the cell.
    expect(
      brandTableMarkdown([
        { code: "fkas", displayName: "Fjordkraft", segments: ["private", "company"] },
        { code: "fkse", displayName: "Tele|net", segments: ["private"] },
      ])
    ).toBe(
      [
        "| Code | Display name | Segments |",
        "| --- | --- | --- |",
        "| `fkas` | Fjordkraft | private, company |",
        "| `fkse` | Tele\\|net | private |",
      ].join("\n")
    );
  });
  it("prints each colour token's purpose, and its supplied hex or Per theme", () => {
    // Unit under test: colorTokenTableMarkdown. Oracle: these hand-written rows, with an asterisk in
    // a description escaped so it prints as written rather than opening emphasis.
    expect(
      colorTokenTableMarkdown([
        { name: "--background", isColor: true, description: "The page fill." },
        {
          name: "--brand-fkas",
          isColor: true,
          description: "A brand-* primitive, the *same* everywhere.",
          constantValue: "#FF5604",
        },
      ])
    ).toBe(
      [
        "| Token | What it is for | Value |",
        "| --- | --- | --- |",
        "| `--background` | The page fill. | Per theme |",
        "| `--brand-fkas` | A brand-\\* primitive, the \\*same\\* everywhere. | `#FF5604` |",
        "",
        "Per theme marks a token whose color changes with the theme. [Palettes & contrast](/foundations/palettes) lists the palette steps of every brand and segment, and the color of each role in every theme.",
      ].join("\n")
    );
  });

  it("prints the palette inspector's tables under their headings, with each role and failing pair in every theme", () => {
    // Unit under test: paletteInspectorPrint. Oracle: the markdown below, written by hand from this
    // two-brand catalog. Telinet allows only the private segment and has a branded theme whose dark
    // pair falls below AA. Fjordkraft's company palette 1 starts with a step that points at another,
    // its private foreground equals a ramp step, and two of the three neutral themes share a
    // foreground, which prints as every other theme's.
    const scheme = (values: readonly string[], ratio: number): PaletteScheme => ({
      values,
      aliases: values.map(() => null),
      ratios: [ratio],
    });
    const theme = (
      identity: PaletteBrandTheme["identity"],
      segment: PaletteBrandTheme["segment"],
      seed: "50" | "100" | null,
      light: PaletteScheme,
      dark: PaletteScheme = light
    ): PaletteBrandTheme => ({
      identity,
      segment,
      seeds: { neutral: null, 1: seed, 2: null },
      schemes: { light, dark },
    });
    const catalog: PaletteCatalog = {
      tokens: ["background", "foreground", "brand-1-50", "brand-1-100"],
      roles: ["background", "foreground"],
      ramps: [
        {
          scale: "1",
          steps: [
            { step: "50", token: "brand-1-50" },
            { step: "100", token: "brand-1-100" },
          ],
        },
      ],
      pairs: [{ foreground: "foreground", background: "background", kind: "text-grade" }],
      brands: [
        {
          code: "fkas",
          name: "Fjordkraft",
          segments: ["private", "company"],
          themes: [
            theme("neutral", "private", "100", {
              ...scheme(["#FFFFFF", "#FF0000", "#FFF0F0", "#FF0000"], 3.999),
              aliases: ["popover", null, null, null],
            }),
            theme("neutral", "company", null, {
              ...scheme(["#FFFFFF", "#000000", "#FF0000", "#FF0000"], 3.999),
              aliases: [null, null, "brand-1-100", null],
            }),
          ],
        },
        {
          code: "fkse",
          name: "Telinet",
          segments: ["private"],
          themes: [
            theme("neutral", "private", "50", scheme(["#FFFFFF", "#000000", "#F0F0FF", "#0000FF"], 7)),
            theme(
              "branded",
              "private",
              "50",
              scheme(["#EEEEEE", "#000000", "#F0F0FF", "#0000FF"], 4.6),
              scheme(["#000000", "#EEEEEE", "#F0F0FF", "#0000FF"], 2.5)
            ),
          ],
        },
      ],
    };
    const legend = (identity: string) =>
      `A theme is named by its brand code and segment: \`fkas-private\` is the theme \`${identity}-fkas-private\`. The brand codes are \`fkas\` Fjordkraft and \`fkse\` Telinet. A cell lists each color and the themes that paint it. A color more than half the themes share comes last, as every other theme's.`;
    const snapshot = "Neutral identity, Private segment and Light scheme";

    expect(
      paletteInspectorPrint(catalog, { identity: "neutral", segment: "private", scheme: "light" })
    ).toEqual({
      _tag: "Adds",
      inPlace:
        "The tables print under the headings below: each segment's brand palettes under Brand palettes, each role's color in every theme under Roles and in [Roles in every Neutral theme](/foundations/palettes#roles-neutral) and [Roles in every Branded theme](/foundations/palettes#roles-branded), and the contrast pairs under Contrast.",
      sections: new Map([
        [
          "brand-palettes",
          {
            markdown: [
              "The brand palettes are the same in every identity and color scheme, so they print once per segment.",
              "",
              "Brand palettes, Private segment:",
              "",
              "| Step | Fjordkraft | Telinet |",
              "| --- | --- | --- |",
              "| `brand-1-50` | `#FFF0F0` | `#F0F0FF` seed |",
              "| `brand-1-100` | `#FF0000` seed | `#0000FF` |",
              "",
              "Brand palettes, Company segment:",
              "",
              "| Step | Fjordkraft | Telinet |",
              "| --- | --- | --- |",
              "| `brand-1-50` | `#FF0000` → `brand-1-100` | Private only |",
              "| `brand-1-100` | `#FF0000` | Private only |",
            ].join("\n"),
            subsections: [],
          },
        ],
        [
          "roles",
          {
            markdown: [
              "For a role's color in another theme, read [Roles in every Neutral theme](/foundations/palettes#roles-neutral) or [Roles in every Branded theme](/foundations/palettes#roles-branded), which give every theme in both color schemes.",
              "",
              `A snapshot of the roles in the ${snapshot}, with the token each role points at:`,
              "",
              "| Role | Fjordkraft | Telinet |",
              "| --- | --- | --- |",
              "| `background` | `#FFFFFF` → `popover` | `#FFFFFF` |",
              "| `foreground` | `#FF0000` = `brand-1-100` | `#000000` |",
            ].join("\n"),
            subsections: [
              {
                id: "roles-neutral",
                depth: 3,
                markdown: [
                  "### Roles in every Neutral theme",
                  "",
                  `Each role's color in every Neutral theme, light and dark. ${legend("neutral")}`,
                  "",
                  "Neutral identity, Light scheme:",
                  "",
                  "| Role | Color, by theme |",
                  "| --- | --- |",
                  "| `background` | `#FFFFFF` in every theme |",
                  "| `foreground` | `#FF0000` `fkas-private`; `#000000` every other theme |",
                  "",
                  "Neutral identity, Dark scheme:",
                  "",
                  "| Role | Color, by theme |",
                  "| --- | --- |",
                  "| `background` | `#FFFFFF` in every theme |",
                  "| `foreground` | `#FF0000` `fkas-private`; `#000000` every other theme |",
                ].join("\n"),
              },
              {
                id: "roles-branded",
                depth: 3,
                markdown: [
                  "### Roles in every Branded theme",
                  "",
                  `Each role's color in every Branded theme, light and dark. ${legend("branded")}`,
                  "",
                  "Branded identity, Light scheme:",
                  "",
                  "| Role | Color, by theme |",
                  "| --- | --- |",
                  "| `background` | `#EEEEEE` in every theme |",
                  "| `foreground` | `#000000` in every theme |",
                  "",
                  "Branded identity, Dark scheme:",
                  "",
                  "| Role | Color, by theme |",
                  "| --- | --- |",
                  "| `background` | `#000000` in every theme |",
                  "| `foreground` | `#EEEEEE` in every theme |",
                ].join("\n"),
              },
            ],
          },
        ],
        [
          "contrast",
          {
            markdown: [
              `Contrast, text-grade pairs, ${snapshot}. Fuse's contrast gate holds each at 4.5:1 in every theme and scheme.`,
              "",
              "| Pair | Fjordkraft | Telinet |",
              "| --- | --- | --- |",
              "| `foreground` on `background` | 3.99:1 Below AA | 7.00:1 AAA |",
              "",
              `1 cell below AA in the ${snapshot}.`,
              "",
              "The pairs below AA in every theme, by color scheme, identity and brand:",
              "",
              "- Fjordkraft, `neutral-fkas-private`, Light: `foreground` on `background` 3.99:1",
              "- Fjordkraft, `neutral-fkas-company`, Light: `foreground` on `background` 3.99:1",
              "- Telinet, `neutral-fkse-private`, Light: none",
              "- Telinet, `branded-fkse-private`, Light: none",
              "- Fjordkraft, `neutral-fkas-private`, Dark: `foreground` on `background` 3.99:1",
              "- Fjordkraft, `neutral-fkas-company`, Dark: `foreground` on `background` 3.99:1",
              "- Telinet, `neutral-fkse-private`, Dark: none",
              "- Telinet, `branded-fkse-private`, Dark: `foreground` on `background` 2.50:1",
            ].join("\n"),
            subsections: [],
          },
        ],
      ]),
    });
  });
});
