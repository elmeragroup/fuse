import { fromMarkdown } from "mdast-util-from-markdown";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import manifest from "../package.json" with { type: "json" };
import { resolveComponentPaths } from "../scripts/lib/components.ts";
import { inspectComponentDemos } from "../scripts/lib/docs-inspection.ts";
import { ProblemLog } from "../scripts/lib/errors.ts";
import { componentPropAnchors, componentSections, joinSections } from "../scripts/lib/markdown.ts";
import { COMPOSITION_PAGES, parseComponentPage } from "../scripts/lib/page-source.ts";
import { fuseSrc, librarySources, repoRelative, tailwindThemeCss } from "../scripts/lib/paths.ts";
import { loadModule } from "../scripts/lib/recipe-values.ts";
import {
  missingNavRoutes,
  missingStudioRoutes,
  staticRouteFiles,
  studioRouteFile,
} from "../scripts/lib/routes.ts";
import { readRscStatus } from "../scripts/lib/rsc-status.ts";
import { collectRecipeTokenSources } from "../scripts/lib/sources.ts";
import type { SourceRoots } from "../scripts/lib/sources.ts";
import { extractTokens, readColorTokenMap, readUtilityTokenMap } from "../scripts/lib/tokens.ts";
import { readComponentApi } from "../src/lib/api-source";
import type { DocsComponent } from "../src/lib/docs-model";
import { STATIC_PAGES } from "../src/lib/pages";
import { STUDIO_PAGES } from "../src/studio/registration";

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = join(here, "..");
const repoRoot = join(here, "../../..");
const fuseCss = readFileSync(join(repoRoot, "packages/fuse-core/src/styles/fuse.css"), "utf8");
const colors = readColorTokenMap(fuseCss);
const utilities = readUtilityTokenMap(fuseCss, readFileSync(tailwindThemeCss(), "utf8"));

describe("docs generation ownership", () => {
  const { scripts } = manifest;
  const turbo = readFileSync(join(docsRoot, "turbo.json"), "utf8");

  // Unit under test: the actual package scripts, evaluated by sh. Oracle: the preparation
  // graph shared with pr-shots. Record the process boundary without building or starting Next.
  it.each([
    { script: "dev", start: /^next dev\b/ },
    { script: "generate", start: /^node .*scripts\/generate\.ts\b/ },
  ] as const)("prepares $script once and stops on a failed prerequisite", ({ script, start }) => {
    const run = (hash: string, prepareStatus: number) => {
      const shell = `
        turbo() { echo "turbo $*"; return "$PREPARE_STATUS"; }
        next() { echo "next $*"; }
        node() { echo "node $*"; }
        ${scripts[script]}
      `;
      const result = spawnSync("/bin/sh", ["-c", shell], {
        encoding: "utf8",
        env: { NODE_ENV: "test", PATH: "/dev/null", TURBO_HASH: hash, PREPARE_STATUS: String(prepareStatus) },
      });
      expect(result.stderr).toBe("");
      return { status: result.status, commands: result.stdout.trim().split("\n") };
    };
    const prepare: unknown = expect.stringContaining(`turbo run ${script}:prepare --filter=docs`);
    const launch: unknown = expect.stringMatching(start);
    expect(run("", 0)).toEqual({ status: 0, commands: [prepare, launch] });
    expect(run("", 1)).toEqual({ status: 1, commands: [prepare] });
    expect(run("task-hash", 1)).toEqual({ status: 0, commands: [launch] });
  });

  it("lets Turbo own generate before build and type-check, never nesting it in the package scripts", () => {
    expect(scripts.build).toBe("next build");
    expect(scripts["type-check"]).toBe(
      "next typegen && tsrs --noEmit && tsrs --noEmit -p tsconfig.node.json"
    );
    expect(scripts.build).not.toContain("pnpm run generate");
    expect(scripts["type-check"]).not.toContain("pnpm run generate");

    const build = /"build":\s*\{([^{}]*)\}/s.exec(turbo)?.[1];
    const typeCheck = /"type-check":\s*\{([^{}]*)\}/s.exec(turbo)?.[1];
    expect(build, "turbo.json is missing a build task block").toBeDefined();
    expect(typeCheck, "turbo.json is missing a type-check task block").toBeDefined();
    expect(build).toMatch(/"dependsOn"\s*:\s*\[[^\]]*"generate"/);
    expect(typeCheck).toMatch(/"dependsOn"\s*:\s*\[[^\]]*"generate"/);
  });
});

describe("authored page.mdx as generation input", () => {
  function page(...body: readonly string[]): string {
    return ["---", "lede: >", "  First line", "  second line", "---", "", ...body].join("\n");
  }

  const INTRO = '<ComponentIntro slug="button" />';
  const DEFAULT_DEMO = '<DefaultDemo slug="button" file="button-demo.tsx" />';
  const API_REFERENCE = '<ApiReference slug="button" />';
  const TOKENS = '<ComponentTokens slug="button" />';
  const USAGE = ["## Usage", "", "```tsx", "<A />", "```", ""];

  /** A page with a default stage, so generation holds it to the Usage shape, around `body`. */
  function usagePage(body: readonly string[]): string {
    return page(INTRO, DEFAULT_DEMO, "", ...body, "", API_REFERENCE, TOKENS);
  }

  it("folds a `>` lede and reads the demos the page renders, in order", () => {
    const parsed = parseComponentPage(
      usagePage([
        ...USAGE,
        "## Examples",
        "",
        '<Demo slug="button" id="variants" title="Variants" level={3} file="button-variant-matrix.tsx">',
        "  <ButtonVariantMatrix />",
        "</Demo>",
        "",
        '<Demo slug="button" id="sizes" title="Sizes" level={3} file="button-sizes.tsx">',
        "  <ButtonSizes />",
        "</Demo>",
      ]),
      "button",
      "button/page.mdx"
    );
    expect(parsed.lede).toBe("First line second line");
    expect(parsed.demos).toEqual([
      { id: "variants", title: "Variants", file: "button-variant-matrix.tsx", depth: 3 },
      { id: "sizes", title: "Sizes", file: "button-sizes.tsx", depth: 3 },
    ]);
  });

  it("reads the Usage shape: the default stage, the Usage code and the examples, in page order", () => {
    const parsed = parseComponentPage(
      page(
        '<ComponentIntro slug="button" />',
        "",
        '<DefaultDemo slug="button" file="button-demo.tsx">',
        "  <ButtonDemo />",
        "</DefaultDemo>",
        "",
        "## Usage",
        "",
        "```tsx",
        'import { Button } from "@elmeragroup/fuse/button";',
        "",
        "<Button>Button</Button>",
        "```",
        "",
        "## Examples",
        "",
        "<Demo",
        '  slug="button"',
        '  id="outline"',
        '  title="Outline"',
        "  level={3}",
        '  file="button-outline.tsx">',
        "  <ButtonOutline />",
        "</Demo>",
        "",
        '<Demo slug="button" id="ghost" title="Ghost" level={3} file="button-ghost.tsx" />',
        "",
        '<ApiReference slug="button" />',
        "",
        '<ComponentTokens slug="button" />'
      ),
      "button",
      "button/page.mdx"
    );
    expect(parsed.defaultDemo).toBe("button-demo.tsx");
    expect(parsed.usage).toBe(
      'import { Button } from "@elmeragroup/fuse/button";\n\n<Button>Button</Button>'
    );
    expect(parsed.sections).toEqual([
      { kind: "heading", id: "usage", title: "Usage", depth: 2 },
      { kind: "heading", id: "examples", title: "Examples", depth: 2 },
      { kind: "demo", id: "outline", title: "Outline", depth: 3 },
      { kind: "demo", id: "ghost", title: "Ghost", depth: 3 },
    ]);
    // The default stage is untitled, so it is no demo of the outline.
    expect(parsed.demos.map((demo) => demo.file)).toEqual(["button-outline.tsx", "button-ghost.tsx"]);
  });

  // `title` is the one frontmatter key that used to be legal: the page title is derived
  // from the slug, so a page that still declares one fails instead of carrying a second
  // name. An arbitrary key is rejected by the same branch, named in the message.
  it.each([
    ["an unknown frontmatter key", "---\ntitle: Button\nlede: Y\n---\n", /unknown frontmatter key/],
    ["an unknown frontmatter key, named", "---\nlede: Y\nnope: 1\n---\n", /unknown frontmatter key "nope"/],
    ["a missing lede", "---\nlede:\n---\n", /"lede" is required/],
    [
      "a component page with no <DefaultDemo>",
      page('<Demo slug="button" id="a" title="A" file="a.tsx" />', "", "## Limits"),
      /x\.mdx: a component page follows the Usage shape, but it renders no <DefaultDemo>/,
    ],
    [
      "a <Demo> missing its file attribute",
      usagePage([...USAGE, "## Examples", '<Demo slug="button" id="a" title="A" level={3} />']),
      /missing its "file" attribute/,
    ],
    [
      "a <Demo> naming another page's slug",
      usagePage([...USAGE, "## Examples", '<Demo slug="card" id="a" title="A" level={3} file="a.tsx" />']),
      /names slug "card" on the "button" page/,
    ],
    [
      "a <Demo> heading level other than 3",
      usagePage([...USAGE, "## Examples", '<Demo slug="button" id="a" title="A" level={4} file="a.tsx" />']),
      /must be a level=\{3\} example, not level=\{4\}/,
    ],
    [
      "a Usage-shaped page with no code block under Usage",
      usagePage(["## Usage", "", "## Examples"]),
      /"## Usage" holds 0 code blocks, not one/,
    ],
    [
      "a Usage-shaped page with two code blocks under Usage",
      usagePage(["## Usage", "", "```tsx", "<A />", "```", "", "```tsx", "<B />", "```", "", "## Examples"]),
      /"## Usage" holds 2 code blocks, not one/,
    ],
    [
      "a level-3 demo outside Examples on a Usage-shaped page",
      usagePage([
        "## Usage",
        "",
        "```tsx",
        "<A />",
        "```",
        '<Demo slug="button" id="a" title="A" level={3} file="a.tsx" />',
        "",
        "## Examples",
      ]),
      /the demo "a" is not a level=\{3\} demo under "## Examples"/,
    ],
    [
      "a demo with no level under Examples on a Usage-shaped page",
      usagePage([
        "## Usage",
        "",
        "```tsx",
        "<A />",
        "```",
        "",
        "## Examples",
        '<Demo slug="button" id="a" title="A" file="a.tsx" />',
      ]),
      /must be a level=\{3\} example, not level unset/,
    ],
    [
      'a demo whose level is the string "3", which the demo frame renders as an h2',
      usagePage([...USAGE, "## Examples", '<Demo slug="button" id="a" title="A" level="3" file="a.tsx" />']),
      /must be a level=\{3\} example, not level="3"/,
    ],
    [
      "a demo whose only level is data-level={3}, which the demo frame does not read",
      usagePage([
        ...USAGE,
        "## Examples",
        '<Demo slug="button" id="a" title="A" data-level={3} file="a.tsx" />',
      ]),
      /must be a level=\{3\} example, not level unset/,
    ],
    [
      "prose on a Usage-shaped page",
      usagePage([
        "<Prose>",
        "A rule.",
        "</Prose>",
        "## Usage",
        "",
        "```tsx",
        "<A />",
        "```",
        "",
        "## Examples",
      ]),
      /it renders <Prose>/,
    ],
    [
      "a self-closing <Prose> on a Usage-shaped page",
      usagePage(['<Prose children="A rule." />', ...USAGE, "## Examples"]),
      /it renders <Prose>/,
    ],
    [
      "a Usage-shaped page with no intro",
      page(DEFAULT_DEMO, ...USAGE, "## Examples", API_REFERENCE, TOKENS),
      /it renders no <ComponentIntro>/,
    ],
    [
      "a Usage-shaped page with its API reference before Usage",
      page(INTRO, DEFAULT_DEMO, API_REFERENCE, ...USAGE, "## Examples", TOKENS),
      /its <ApiReference> comes before "## Examples"/,
    ],
    [
      "a Usage-shaped page with no tokens part",
      page(INTRO, DEFAULT_DEMO, ...USAGE, "## Examples", API_REFERENCE),
      /it renders no <ComponentTokens>/,
    ],
    [
      "another heading on a Usage-shaped page",
      usagePage(["## Usage", "", "```tsx", "<A />", "```", "", "## Examples", "", "## Notes"]),
      /its headings are ## Usage, ## Examples, ## Notes/,
    ],
    [
      "a second <DefaultDemo>",
      usagePage(['<DefaultDemo slug="button" file="b.tsx" />', ...USAGE, "## Examples"]),
      /at most one <DefaultDemo>/,
    ],
  ] as const)("rejects %s rather than ignoring it", (_case, source, message) => {
    expect(() => parseComponentPage(source, "button", "x.mdx")).toThrow(message);
  });

  describe("the Composition section", () => {
    const [allowed = ""] = COMPOSITION_PAGES.keys();
    const COMPOSITION = [
      "## Composition",
      "",
      "<Prose>",
      "",
      "Put each field inside the form.",
      "",
      "</Prose>",
      "",
    ];
    const EXAMPLE = `<Demo slug="${allowed}" id="a" title="A" level={3} file="a.tsx" />`;

    /** A Usage-shaped page of the first page allowed a Composition section, around `body`. */
    function allowedPage(body: readonly string[]): string {
      return page(
        `<ComponentIntro slug="${allowed}" />`,
        `<DefaultDemo slug="${allowed}" file="demo.tsx" />`,
        "",
        ...body,
        "",
        `<ApiReference slug="${allowed}" />`,
        `<ComponentTokens slug="${allowed}" />`
      );
    }

    it("reads it between Usage and Examples, with its markdown and at most one code block", () => {
      const parsed = parseComponentPage(
        allowedPage([
          ...USAGE,
          "## Composition",
          "",
          "<Prose>",
          "",
          "Put each field inside the form.",
          "",
          "```tsx",
          "<B />",
          "```",
          "",
          "</Prose>",
          "",
          "## Examples",
          EXAMPLE,
        ]),
        allowed,
        "x.mdx"
      );
      expect(parsed.usage).toBe("<A />");
      expect(parsed.composition).toBe("Put each field inside the form.\n\n```tsx\n<B />\n```");
      expect(parsed.sections).toEqual([
        { kind: "heading", id: "usage", title: "Usage", depth: 2 },
        { kind: "heading", id: "composition", title: "Composition", depth: 2 },
        { kind: "heading", id: "examples", title: "Examples", depth: 2 },
        { kind: "demo", id: "a", title: "A", depth: 3 },
      ]);
    });

    it("rejects it on a page outside COMPOSITION_PAGES", () => {
      expect(COMPOSITION_PAGES.has("button")).toBe(false);
      expect(() =>
        parseComponentPage(usagePage([...USAGE, ...COMPOSITION, "## Examples"]), "button", "x.mdx")
      ).toThrow(/"button" is not in COMPOSITION_PAGES/);
    });

    it.each([
      [
        "after Examples",
        [...USAGE, "## Examples", EXAMPLE, "", ...COMPOSITION],
        /its headings are ## Usage, ## Examples, ## Composition, not "## Usage", an optional "## Composition", then "## Examples"/,
      ],
      [
        "before Usage",
        [...COMPOSITION, ...USAGE, "## Examples"],
        /its headings are ## Composition, ## Usage, ## Examples/,
      ],
      [
        "with two code blocks",
        [
          ...USAGE,
          "## Composition",
          "<Prose>",
          "```tsx",
          "<B />",
          "```",
          "```tsx",
          "<C />",
          "```",
          "</Prose>",
          "## Examples",
        ],
        /"## Composition" holds 2 code blocks, not one at most/,
      ],
      [
        "with a demo in it",
        [...USAGE, ...COMPOSITION, EXAMPLE, "", "## Examples"],
        /the demo "a" is not a level=\{3\} demo under "## Examples"/,
      ],
      [
        "as markdown outside <Prose>",
        [...USAGE, "## Composition", "", "Put each field inside the form.", "", "## Examples"],
        /"## Composition" is not one <Prose> block of markdown/,
      ],
      [
        "as two <Prose> blocks",
        [...USAGE, ...COMPOSITION, "<Prose>", "More.", "</Prose>", "## Examples"],
        /"## Composition" renders 2 <Prose> blocks, not one/,
      ],
      [
        "with <Prose> elsewhere on the page",
        ["<Prose>", "A rule.", "</Prose>", ...USAGE, ...COMPOSITION, "## Examples"],
        /it renders <Prose> outside "## Composition"/,
      ],
    ] as const)("rejects it %s", (_case, body, message) => {
      expect(() => parseComponentPage(allowedPage(body), allowed, "x.mdx")).toThrow(message);
    });
  });

  it("collects ATX headings for the TOC and reads fenced code as source, not structure", () => {
    const fenced = [
      "## not a heading",
      '<Demo slug="button" id="fenced" title="Fenced" file="fenced.tsx" />',
    ];
    const parsed = parseComponentPage(
      usagePage(["## Usage", "", "```tsx", ...fenced, "```", "", "## Examples"]),
      "button",
      "button/page.mdx"
    );
    expect(parsed.sections).toEqual([
      { kind: "heading", id: "usage", title: "Usage", depth: 2 },
      { kind: "heading", id: "examples", title: "Examples", depth: 2 },
    ]);
    expect(parsed.usage).toBe(fenced.join("\n"));
    expect(parsed.demos).toEqual([]);
  });
});

describe("demo file checks", () => {
  /** A client demo and a server file, so only the directive tells the two apart. */
  const demosDir = join(here, "fixtures", "demo-file-checks");

  /** The problems generation reports for a Usage-shaped Button page with this default stage. */
  function problemsFor(defaultDemo: string): readonly string[] {
    const source = [
      "---",
      "lede: A button.",
      "---",
      '<ComponentIntro slug="button" />',
      `<DefaultDemo slug="button" file="${defaultDemo}" />`,
      "## Usage",
      "```tsx",
      "<Button />",
      "```",
      "## Examples",
      '<ApiReference slug="button" />',
      '<ComponentTokens slug="button" />',
    ].join("\n");
    const problems = new ProblemLog();
    inspectComponentDemos(
      {
        slug: "button",
        page: parseComponentPage(source, "button", "button/page.mdx"),
        paths: { ...resolveComponentPaths("button"), demosDir },
      },
      problems
    );
    return problems.problems;
  }

  it("holds the default stage to the checks every demo gets, without listing it as a demo", () => {
    const relative = (file: string): string => repoRelative(join(demosDir, file));
    // A client default stage passes; the server file beside it is only never rendered.
    expect(problemsFor("button-demo.tsx")).toEqual([
      "button: demo file button-server.tsx is never rendered by the page",
    ]);
    expect(problemsFor("button-server.tsx")).toContain(
      `${relative("button-server.tsx")}: a demo must start with a "use client" directive`
    );
    expect(problemsFor("button-missing.tsx")).toContain(
      `${relative("button-missing.tsx")}: the page renders this demo, but the file does not exist`
    );
  });
});

describe("nav destination verification", () => {
  it("names the entry that would ship a 404, so generation fails instead of the SideNav", () => {
    // The probe stands in for a deleted or renamed route file. The generation pass turns
    // exactly this list into problems, and a non-empty problem log fails the docs build.
    const gone = new Set(staticRouteFiles("/handbook/tokens"));
    expect(missingNavRoutes(STATIC_PAGES, (file) => !gone.has(file))).toEqual(["/handbook/tokens"]);
    // A route authored as MDX alone is a route.
    expect(missingNavRoutes(STATIC_PAGES, (file) => file.endsWith("page.mdx"))).toEqual([]);
    expect(missingNavRoutes(STATIC_PAGES, () => false)).toEqual(STATIC_PAGES.map((page) => page.href));
  });

  it("names a studio page whose route is gone, under the studio route group", () => {
    expect(studioRouteFile("/studio").endsWith(join("src", "app", "(studio)", "studio", "page.tsx"))).toBe(
      true
    );
    expect(missingStudioRoutes(STUDIO_PAGES, () => false)).toEqual(STUDIO_PAGES.map((page) => page.href));
    expect(missingStudioRoutes()).toEqual([]);
  });
});

describe("RSC classification", () => {
  it("reads a leading directive, not a later string expression", () => {
    expect(readRscStatus('"use client";\n\nexport const a = 1;\n')).toBe("client");
    expect(readRscStatus("// comment\n'use client';\nexport const a = 1;\n")).toBe("client");
    expect(readRscStatus('/** doc */\n"use strict";\n"use client";\n')).toBe("client");
    expect(readRscStatus('export const a = 1;\n"use client";\n')).toBe("server");
    expect(readRscStatus("export const a = 1;\n")).toBe("server");
  });
});

/** The token names a component lists, as generation reads them. */
async function componentTokens(
  componentDir: string,
  roots: SourceRoots = librarySources
): Promise<readonly string[]> {
  const recipe = await collectRecipeTokenSources({ componentDir, roots, load: loadModule });
  return extractTokens({ ...recipe, colors, utilities }).map((token) => token.name);
}

describe("token extraction", () => {
  it("resolves colour utilities, var() and the Tailwind variable shorthand", () => {
    const tokens = extractTokens({
      sources: [
        'const a = "bg-primary hover:text-error/20 h-(--control-h-md) text-sm";',
        'const b = "text-(length:--control-text) leading-(--control-leading)";',
      ],
      classes: [],
      stylesheets: [".x { color: var(--foreground); }"],
      colors,
      utilities: readUtilityTokenMap("", ""),
    });
    expect(tokens.map((token) => token.name)).toEqual([
      "--control-h-md",
      "--control-leading",
      "--control-text",
      "--error",
      "--foreground",
      "--primary",
    ]);
    expect(tokens.find((token) => token.name === "--primary")?.isColor).toBe(true);
    expect(tokens.find((token) => token.name === "--control-h-md")?.isColor).toBe(false);
  });

  it("reads the variable of a shorthand with a fallback", () => {
    const tokens = extractTokens({
      sources: ['const a = "text-2xl leading-(--heading-1-leading,2.5rem)";'],
      classes: [],
      stylesheets: [],
      colors,
      utilities: readUtilityTokenMap("", ""),
    });
    expect(tokens).toEqual([{ name: "--heading-1-leading", isColor: false }]);
  });

  it("skips a variable name that a template literal or a placeholder finishes", () => {
    const tokens = extractTokens({
      sources: [
        "const paint = `var(--chart-color-${key}, var(--${role}))`;",
        "/** The paint a mark reads, `var(--chart-color-<key>, var(--<role>))`. */",
      ],
      classes: [],
      stylesheets: [],
      colors,
      utilities: readUtilityTokenMap("", ""),
    });
    expect(tokens).toEqual([]);
  });

  it("skips a partial variable name in a utility body and an inline theme value", () => {
    const tokens = extractTokens({
      sources: [],
      classes: ["series rounded-x"],
      stylesheets: [],
      colors,
      utilities: readUtilityTokenMap(
        [
          "@utility series { fill: var(--chart-color-_series); stroke: var(--series-stroke); }",
          "@theme inline { --radius-x: calc(var(--radius) - var(--step-_n)); }",
        ].join("\n"),
        ""
      ),
    });
    expect(tokens.map((token) => token.name)).toEqual(["--radius", "--series-stroke"]);
  });

  it("reads a theme colour named in an arbitrary value as its role", () => {
    const tokens = extractTokens({
      sources: [
        'const a = "bg-[repeating-linear-gradient(45deg,transparent,--theme(--color-selection-disabled-hatch)_8px)]";',
      ],
      classes: [],
      stylesheets: [],
      colors,
      utilities: readUtilityTokenMap("", ""),
    });
    expect(tokens).toEqual([{ name: "--selection-disabled-hatch", isColor: true }]);
  });

  it("maps a colour utility with a fallback to its first token", () => {
    const map = readColorTokenMap(
      "@theme inline {\n  --color-ring: var(--ring);\n  --color-edge: var(--edge, var(--border));\n}\n"
    );
    expect([...map]).toEqual([
      ["ring", "--ring"],
      ["edge", "--edge"],
    ]);
  });

  it.each([
    [
      "Button",
      "button",
      expect.arrayContaining([
        "--primary",
        "--primary-foreground",
        "--secondary",
        "--secondary-foreground",
        "--muted",
        "--foreground",
        "--button-outline",
        "--button-outline-width",
        "--ring",
        "--error",
        "--success",
        "--secondary-hover",
        "--radius-button",
        "--control-h-md",
        "--control-px-button-md",
      ]),
    ],
    // Dialog's recipe module lives in core, under the same path as Dialog's folder. The walk reads it
    // as Dialog's own module, so the overlay classes it imports count, and they paint the popover.
    ["Dialog", "dialog", expect.arrayContaining(["--popover", "--popover-foreground"])],
    // The smaller set: exactly these two, nothing more.
    ["ScrollArea", "scroll-area", ["--border", "--ring"]],
    // The line paints through the `mark-fill-*` utility in fuse.css, not a Tailwind `bg-*` class.
    ["Separator", "separator", ["--border"]],
  ] as const)("extracts the tokens consumed by %s", async (_name, directory, expected) => {
    expect(await componentTokens(join(fuseSrc, "components", directory))).toEqual(expected);
  });

  const fixtureRoot = join(here, "fixtures/recipe-tokens");

  // The fixture library has no core: its core root is a folder that does not exist.
  const fixtureRoots: SourceRoots = { fuse: fixtureRoot, core: join(here, "fixtures/recipe-tokens-core") };
  const fixtureTokens = (component: string): Promise<readonly string[]> =>
    componentTokens(join(fixtureRoot, component), fixtureRoots);

  it("lists the rows of a shared recipe a component's own module selects, not the whole recipe", async () => {
    // `styles/metrics.ts` also binds `--m-h-xs`, `--m-h-lg` and `--m-gap`, which the widget never paints.
    expect(await fixtureTokens("widget")).toEqual(["--m-h-md", "--m-h-sm"]);
  });

  // No module here calls `metricHeight` where an export evaluates the call. Each one calls it inside
  // a function body, aliases it, or hands it to `map` as a value. Evaluation cannot see the size it
  // picks, so the component lists every row `styles/metrics.ts` spells. The private helper fixture
  // renders `lg` only through an exported function, so `--m-h-lg` comes from that read alone. The
  // extend config names the recipe outside a `tv()` call, so evaluating its module enumerates none
  // of its rows. The private extend passes it to a `tv()` call the module does not export, which
  // evaluation never enumerates either. The private binding and the plain object call it at module
  // scope, but no string or `tv()` recipe the module exports holds the result, so evaluation never
  // reads it. The bound leak's exported recipe reads one slot of a private binding that a function
  // body also reads.
  it.each([
    "separate-export",
    "namespace",
    "private-helper",
    "alias",
    "passed",
    "extend-config",
    "private-extend",
    "private-binding",
    "plain-object",
    "bound-leak",
  ])(
    "reads a builder's module whole when %s reaches it other than by a call an export evaluates",
    async (component) => {
      expect(await fixtureTokens(component)).toEqual([
        "--m-gap",
        "--m-h-lg",
        "--m-h-md",
        "--m-h-sm",
        "--m-h-xs",
      ]);
    }
  );

  // `shadowed` also calls a parameter named like the import inside a function body. `bound` calls
  // the recipe into a private binding whose slot the exported recipe reads.
  it.each(["shadowed", "namespace-module-scope", "bound"])(
    "lists only the row %s selects at module scope",
    async (component) => {
      expect(await fixtureTokens(component)).toEqual(["--m-h-md"]);
    }
  );

  it("lists only the rows a recipe paints over the one it extends when its options are `as const`", async () => {
    // The recipe always sets `leading`, so tailwind-merge drops the `--t-lead-sm` the size row sets.
    expect(await fixtureTokens("as-const-extend")).toEqual(["--t-sm", "--t-snug"]);
  });

  it("lists only the rows Span's recipe paints over the Text recipe it extends", async () => {
    // Span always sets `leading`, so tailwind-merge drops the body line heights Text's sizes set,
    // and keeps the body font sizes.
    const names = await componentTokens(join(fuseSrc, "components/span"));
    expect(names).toContain("--body-text");
    expect(names).not.toContain("--body-leading");
  });

  it("lists a recipe beside an export of callbacks that need an argument", async () => {
    expect(await fixtureTokens("callbacks")).toEqual(["--cb-h"]);
  });

  it("lists a compound variant on the arm a boolean axis leaves out", async () => {
    expect(await fixtureTokens("boolean")).toEqual(["--b-flush", "--b-inset"]);
  });

  it("keeps every utility of a class string split by a line break", async () => {
    expect(await fixtureTokens("multiline")).toEqual(["--error", "--primary"]);
  });

  it("reads a text size's line height only when the class leaves the line height to the theme", () => {
    const tokens = extractTokens({
      sources: [],
      classes: ["text-sm text-xs/relaxed"],
      stylesheets: [],
      colors,
      utilities,
    });
    expect(tokens.map((token) => token.name)).toEqual([
      "--leading-relaxed",
      "--text-sm",
      "--text-sm--line-height",
      "--text-xs",
    ]);
  });

  it("lists Description List's base size without the line height its `text-base/6` replaces", async () => {
    const names = await componentTokens(join(fuseSrc, "components/description-list"));
    expect(names).toContain("--text-base");
    expect(names).not.toContain("--text-base--line-height");
  });

  it("lists the variables a theme radius rung reads, as Tooltip's corner does", async () => {
    // `--theme(--radius-md)` inlines `calc(var(--radius) - var(--radius-step, 0px))`.
    const names = await componentTokens(join(fuseSrc, "components/tooltip"));
    expect(names).toEqual(expect.arrayContaining(["--radius-md", "--radius", "--radius-step"]));
  });

  it("leaves out the variables a utility sets itself or through its keyframes", () => {
    const tokens = extractTokens({
      sources: [],
      classes: ["fade"],
      stylesheets: [],
      colors,
      utilities: readUtilityTokenMap(
        [
          "@keyframes grow { from { --a: 0px; } to { --a: var(--size); } }",
          "@utility fade { --size: 1rem; animation: grow auto linear both; mask: linear-gradient(var(--a), var(--b), var(--size)); }",
        ].join("\n"),
        ""
      ),
    });
    expect(tokens.map((token) => token.name)).toEqual(["--b"]);
  });

  it("lists the variables Tabs' `rounded-md` reads through the inline radius rung", async () => {
    // `--radius-md` is `calc(var(--radius) - var(--radius-step, 0px))` in fuse.css's `@theme inline`.
    const names = await componentTokens(join(fuseSrc, "components/tabs"));
    expect(names).toEqual(expect.arrayContaining(["--radius", "--radius-step"]));
  });

  it("lists the theme line height Span's default `leading-snug` reads", async () => {
    const names = await componentTokens(join(fuseSrc, "components/span"));
    expect(names).toContain("--leading-snug");
  });

  it("lists the variables Select's item reads through fuse.css utilities and the theme's text size", async () => {
    const names = await componentTokens(join(fuseSrc, "components/select"));
    // `rounded-inner` reads `--inner-corner`; `text-sm` reads the theme's size and line height.
    expect(names).toEqual(expect.arrayContaining(["--inner-corner", "--text-sm", "--text-sm--line-height"]));
  });
});

describe("markdown endpoint rendering", () => {
  const component: DocsComponent = {
    slug: "widget",
    title: "Widget",
    lede: "A widget.",
    apis: [{ slug: "widget", entry: "@elmeragroup/fuse/widget" }],
    sourcePath: "packages/fuse/src/components/widget/widget.tsx",
    sourceUrl: "https://example.invalid/widget.tsx",
    markdownUrl: "/components/widget.md",
    sections: [
      { kind: "heading", id: "usage", title: "Usage", depth: 2 },
      { kind: "heading", id: "examples", title: "Examples", depth: 2 },
      { kind: "demo", id: "basic", title: "Basic", depth: 3 },
    ],
    usage: 'import { Widget } from "@elmeragroup/fuse/widget";\n\n<Widget />',
    composition: null,
    demos: [
      {
        id: "basic",
        title: "Basic",
        sourcePath: "apps/docs/src/app/(docs)/components/widget/demos/widget-basic.tsx",
        source: "export function WidgetBasic() {}",
      },
    ],
    parts: [
      {
        name: "Widget",
        rsc: "client",
        sourcePath: "packages/fuse/src/components/widget/widget.tsx",
        forwardedFrom: ["@types/react"],
        forwardedCount: 3,
        props: [
          {
            name: "tone",
            origin: "recipe-axis",
            type: '"a" | "b"',
            shortType: null,
            defaultValue: '"a"',
            description: "",
            required: false,
          },
          {
            name: "label",
            origin: "declared",
            type: "string",
            shortType: null,
            defaultValue: null,
            description: "Visible text.",
            required: true,
          },
        ],
      },
    ],
    tokens: [{ name: "--primary", isColor: true }],
  };

  it("carries the demo source, RSC per part on the heading, the tokens list, and a recipe-axis label", () => {
    const markdown = joinSections(componentSections(component));
    expect(markdown).toContain("export function WidgetBasic() {}");
    // RSC is a per-part fact: a badge on the part heading, not a column.
    expect(markdown).toContain("### Widget · RSC: client");
    expect(markdown).toContain("| Prop | Type | Default | Required | Description |");
    expect(markdown).not.toContain("| RSC |");
    expect(markdown).toContain("| `label` | `string` | — | yes | Visible text. |");
    expect(markdown).toContain(
      "| `label` | `string` | — | yes | Visible text. |\n\nIts TypeScript type includes 3"
    );
    expect(markdown).toContain("- `--primary` (color)");
    // A recipe axis is labelled instead of leaving an empty description cell.
    expect(markdown).toContain("| `tone` |");
    expect(markdown).toContain("Recipe axis.");
  });

  it("mirrors a Usage-shaped page: H1, lede, Usage code, Composition, the examples with their source, API, tokens", () => {
    const { usage } = component;
    const composition = "Put each `Widget.Item` inside a `Widget`.";
    const markdown = joinSections(
      componentSections({
        ...component,
        composition,
        sections: [
          { kind: "heading", id: "usage", title: "Usage", depth: 2 },
          { kind: "heading", id: "composition", title: "Composition", depth: 2 },
          { kind: "heading", id: "examples", title: "Examples", depth: 2 },
          { kind: "demo", id: "basic", title: "Basic", depth: 3 },
        ],
      })
    );
    const headings = markdown.split("\n").filter((line) => /^#{1,3} /u.test(line));
    expect(headings).toEqual([
      "# Widget",
      "## Usage",
      "## Composition",
      "## Examples",
      "### Basic",
      "## API reference",
      "### Widget · RSC: client",
      "## Tokens consumed",
    ]);
    expect(markdown).toContain(`## Usage\n\n\`\`\`tsx\n${usage}\n\`\`\``);
    expect(markdown).toContain(`## Composition\n\n${composition}\n\n## Examples`);
    expect(markdown).toContain(
      "### Basic\n\nSource: `apps/docs/src/app/(docs)/components/widget/demos/widget-basic.tsx`"
    );
    expect(markdown).toContain("export function WidgetBasic() {}");
    // The Usage code imports the page's one entry, so the endpoint lists no other import.
    expect(markdown).not.toContain("- Import:");
  });

  it("holds the title, the lede and the import of each extra entry alone in `overview`", () => {
    // The page the generated-output suite reads has one entry, so only this case shows the import lines.
    const [overview] = componentSections({
      ...component,
      apis: [...component.apis, { slug: "widget-extra", entry: "@elmeragroup/fuse/widget-extra" }],
    });
    expect(overview).toEqual({
      id: "overview",
      depth: 2,
      markdown: '# Widget\n\nA widget.\n\n- Import: `import { ... } from "@elmeragroup/fuse/widget-extra";`',
    });
  });

  it("links a component's Guidelines twin from `overview`, after the lede", () => {
    // Oracle: the lead section written out by hand, with the link line between lede and imports.
    const [overview] = componentSections(
      {
        ...component,
        apis: [...component.apis, { slug: "widget-extra", entry: "@elmeragroup/fuse/widget-extra" }],
      },
      { view: "Guidelines", title: "Widget guidelines", markdownUrl: "/components/widget/guidelines.md" }
    );
    expect(overview?.markdown).toBe(
      '# Widget\n\nA widget.\n\nGuidelines: [Widget guidelines](/components/widget/guidelines.md)\n\n- Import: `import { ... } from "@elmeragroup/fuse/widget-extra";`'
    );
  });

  it("fences a demo source holding a three-backtick line so the whole source stays code", () => {
    // Unit under test: componentSections. Oracle: CommonMark, which must read the demo's section
    // as its heading, its file line and one code block holding the source byte for byte.
    const source = "const doc = `\n```ts\nconst a = 1;\n```\n`;";
    const demo = componentSections({
      ...component,
      demos: [{ id: "basic", title: "Basic", sourcePath: "demo.tsx", source }],
    }).find((section) => section.id === "basic");
    const code = fromMarkdown(demo?.markdown ?? "").children.filter((node) => node.type === "code");

    expect(code.map((node) => node.value)).toEqual([source]);
  });

  it("anchors each prop row the API reference prints, and none on an alias page", () => {
    // Unit under test: componentPropAnchors. Oracle: the props tables componentSections prints for
    // the same component, which give a part that repeats another page's part, or a function, none.
    const [widget] = component.parts;
    if (widget === undefined) throw new Error("the fixture has no part");
    const parts = [
      widget,
      { ...widget, name: "Widget.Same", sameAs: { slug: "other", name: "Other.Part" } },
      {
        ...widget,
        name: "useWidget",
        function: {
          signature: "useWidget(): void",
          description: "Reads the widget.",
          parameters: [],
          returns: { type: "void", description: "" },
        },
      },
    ];
    const printed = componentSections({ ...component, parts }).flatMap((section) =>
      [...section.markdown.matchAll(/^\| `([^`]+)` \|/gmu)].map(([, prop = ""]) => `${section.id}-${prop}`)
    );

    expect(componentPropAnchors({ ...component, parts })).toEqual(new Set(printed));
    expect(printed).toEqual(["api-widget-tone", "api-widget-label"]);
    expect(
      componentPropAnchors({ ...component, parts, alias: { slug: "other", name: "Widget", owner: "Other" } })
    ).toEqual(new Set());
  });

  it("keeps the Examples heading of a page with no titled demo, as the page and its TOC do", () => {
    // No page is in this state today, so only a hand-built one shows it.
    const sections = componentSections({
      ...component,
      demos: [],
      sections: [
        { kind: "heading", id: "usage", title: "Usage", depth: 2 },
        { kind: "heading", id: "examples", title: "Examples", depth: 2 },
      ],
    });
    expect(sections.map(({ id, depth }) => ({ id, depth }))).toEqual([
      { id: "overview", depth: 2 },
      { id: "usage", depth: 2 },
      { id: "examples", depth: 2 },
      { id: "api-reference", depth: 2 },
      { id: "api-widget", depth: 3 },
      { id: "tokens-consumed", depth: 2 },
    ]);
    expect(sections[2]?.markdown).toBe("## Examples");
  });
});

describe("Collapsible settle override (Collapsible.Content className)", () => {
  // The `className` row of `Collapsible.Content` hands readers the exact utilities that settle
  // the panel. That sentence is true only while each one cancels what the library applies, and
  // the library side is spread over two files, `panelHeightTransition` and the height variable
  // `Content` appends. So the test reads all three strings from their sources and restates none,
  // and a change to either library file fails it.
  const readOne = (file: string, pattern: RegExp): string => {
    // oxlint-disable-next-line tests/no-source-reading-tests -- docs drift contract: the page's settle utilities must cancel what the library applies, read from the two library files that apply it
    const match = pattern.exec(readFileSync(join(repoRoot, file), "utf8"));
    if (match?.[1] === undefined) {
      throw new Error(`No match for ${String(pattern)} in ${file}`);
    }
    return match[1];
  };

  const applied = [
    readOne(
      "packages/fuse-core/src/styles/panel-height.ts",
      /export const panelHeightTransition = cn\(\s*"([^"]+)"/
    ),
    readOne(
      "packages/fuse-core/src/components/collapsible/collapsible-classes.ts",
      /collapsibleContentClass = cn\(panelHeightTransition, "([^"]+)"\)/
    ),
  ].join(" ");

  const documented = ((): string => {
    // Readers see the generated API reference, so the override is read from its row.
    const description = readComponentApi("collapsible")
      .parts.find((part) => part.name === "Collapsible.Content")
      ?.props.find((prop) => prop.name === "className")?.description;
    const match = /set `className` to\s+`([^`]+)`/u.exec(description ?? "");
    if (match?.[1] === undefined) {
      throw new Error("No settle override in the Collapsible.Content className row");
    }
    return match[1];
  })();

  // Clipping and the height animation are the two things the page promises to switch off;
  // `ease-out` and `duration-150` need no counterpart once `transition` is cancelled.
  const SETTLED = new Set(["overflow", "transition", "h"]);

  /** Index utilities by the variant and property each one sets, keeping only the settled ones. */
  const byTarget = (classes: string): Map<string, string> => {
    const targets = new Map<string, string>();
    for (const utility of classes.split(/\s+/).filter(Boolean)) {
      const colon = utility.lastIndexOf(":");
      const variant = colon === -1 ? "" : utility.slice(0, colon);
      const base = utility.slice(colon + 1);
      const property = base.slice(0, base.indexOf("-"));
      if (SETTLED.has(property)) {
        targets.set(`${variant}|${property}`, base);
      }
    }
    return targets;
  };

  it("cancels every clipping and height utility Collapsible.Content applies", () => {
    const overrides = byTarget(documented);
    for (const [target, base] of byTarget(applied)) {
      expect(overrides.get(target), `documented override is missing ${target}`).toBeDefined();
      expect(overrides.get(target)).not.toBe(base);
    }
  });
});
