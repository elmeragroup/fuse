import * as Effect from "effect/Effect";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { API } from "typescript/sync";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { registeredMdxComponents } from "../scripts/lib/docs-inspection.ts";
import { readMdxFiles } from "../scripts/lib/mdx-page-checks.ts";
import { mdxTypeCheck, mdxTypeChecks } from "../scripts/lib/mdx-type-check.ts";
import { docsRoot } from "../scripts/lib/paths.ts";

/**
 * The prefix that takes a page in a temporary `src`, four levels under `apps/docs`, back to the real
 * `apps/docs/src`: up through the page's folder, `src`, the temporary root and `.cache`.
 */
const REAL_SRC = "../../../../src";

/** A page that renders a data table, whose `labelledBy` prop is required, with or without it. */
function tablePage(attributes: string): string {
  return [
    `import { BrandTable } from "${REAL_SRC}/components/page-data";`,
    "",
    '<h2 id="brands">Brands</h2>',
    "",
    `<BrandTable${attributes} />`,
    "",
  ].join("\n");
}

/** The page line `tablePage` writes the table on. */
const TABLE_LINE = 5;

/**
 * A page whose Button opens on line 3 and writes `disabled={false}` across three lines before a
 * `focusableWhenDisabled` that takes a number where Button takes a boolean.
 */
const MULTI_LINE_PAGE = [
  'import { Button } from "@elmeragroup/fuse";',
  "",
  "<Button",
  "  disabled={",
  "    false",
  "  }",
  "  focusableWhenDisabled={3}",
  "/>",
  "",
].join("\n");

/** A page that renders the registered ComponentIntro, without an import, with a number for its string `slug`. */
const REGISTERED_PAGE = ["# Widgets", "", "<ComponentIntro slug={3} />", ""].join("\n");

/** A check left by an older run that the entry no longer imports, with an import that resolves to nothing. */
const STALE_CHECK = "generated/mdx-type-checks/gone/page.mdx.tsx";

/** One check's text and the diagnostics the docs program reports in it. */
type CheckedFile = {
  readonly lines: readonly string[];
  readonly diagnostics: readonly { readonly code: number; readonly line: number }[];
};

/**
 * Writes `pages` under `root/src`, generates their checks and entry with `mdxTypeChecks` and the
 * names the real MDX provider registers, adds a stale check, and opens `root` with a copy of the
 * docs tsconfig and an `mdx-components.tsx` that re-exports the real provider, so the program holds
 * what the real docs `type-check` holds: the files its `include` and `exclude` pick, and what they
 * import. `root`
 * sits under `apps/docs/.cache`, which git and lint ignore, so the copy's `extends` and the pages'
 * relative imports resolve as they do from `apps/docs`.
 *
 * @returns The semantic diagnostics of each program file under `root/src`, keyed by its path
 *   relative to `src`.
 */
function typeCheck(pages: ReadonlyMap<string, string>, root: string): ReadonlyMap<string, CheckedFile> {
  const src = path.join(root, "src");
  for (const [file, source] of pages) {
    mkdirSync(path.dirname(path.join(src, file)), { recursive: true });
    writeFileSync(path.join(src, file), source);
  }
  const { entry, checks } = mdxTypeChecks(
    Effect.runSync(readMdxFiles(src, new Map())),
    registeredMdxComponents()
  );
  const stale = {
    file: STALE_CHECK,
    source: 'import { Gone } from "./nowhere";\n\nexport const gone = Gone;\n',
  };
  for (const generated of [entry, ...checks, stale]) {
    mkdirSync(path.dirname(path.join(src, generated.file)), { recursive: true });
    writeFileSync(path.join(src, generated.file), generated.source);
  }
  writeFileSync(
    path.join(root, "mdx-components.tsx"),
    `export { useMDXComponents } from "${path.relative(root, path.join(docsRoot, "mdx-components"))}";\n`
  );
  const tsconfig = path.join(root, "tsconfig.json");
  copyFileSync(path.join(docsRoot, "tsconfig.json"), tsconfig);
  const sources = new Map([entry, ...checks, stale].map((generated) => [generated.file, generated.source]));
  const api = new API({ cwd: docsRoot });
  try {
    const project = api.createSnapshot({ openProjects: [tsconfig] }).getConfiguredProject(tsconfig);
    if (project === undefined) throw new Error(`Could not open ${tsconfig}`);
    const files = project.program.getSourceFileNames().filter((file) => file.startsWith(`${src}/`));
    const diagnostics = project.program.getSemanticDiagnostics(files);
    return new Map(
      files.map((file) => {
        const relative = path.relative(src, file);
        return [
          relative,
          {
            lines: (sources.get(relative) ?? "").split("\n"),
            diagnostics: diagnostics
              .filter((diagnostic) => diagnostic.fileName === file)
              .map((diagnostic) => ({
                code: diagnostic.code,
                line: (diagnostic.startPosition?.line ?? -1) + 1,
              })),
          },
        ];
      })
    );
  } finally {
    api.close();
  }
}

/** The check `mdxTypeChecks` writes for a page. */
function checkOf(page: string): string {
  return `generated/mdx-type-checks/${page}.tsx`;
}

describe("mdxTypeChecks through the docs tsconfig", () => {
  let root = "";
  let checked: ReadonlyMap<string, CheckedFile> = new Map();

  beforeAll(() => {
    // Unit under test: the emitted entry and checks, run through the TypeScript compiler and the
    // tsconfig the docs `type-check` uses. Oracles: BrandTable's own props in
    // src/components/page-data.tsx, which require `labelledBy`, and Button's in the library, whose
    // `focusableWhenDisabled` is a boolean, and ComponentIntro's in src/components/component-intro.tsx,
    // whose `slug` is a string.
    const cache = path.join(docsRoot, ".cache");
    mkdirSync(cache, { recursive: true });
    root = mkdtempSync(path.join(cache, "mdx-prop-check-"));
    checked = typeCheck(
      new Map([
        ["passed/page.mdx", tablePage(' labelledBy="brands"')],
        ["missing/page.mdx", tablePage("")],
        ["multi-line/page.mdx", MULTI_LINE_PAGE],
        ["registered/page.mdx", REGISTERED_PAGE],
      ]),
      root
    );
  }, 60_000);

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("type-checks a page that passes every required prop", () => {
    expect(checked.get(checkOf("passed/page.mdx"))?.diagnostics).toEqual([]);
  });

  it("reports a missing required prop on the line under a comment naming the page line", () => {
    const missing = checked.get(checkOf("missing/page.mdx"));
    expect(missing?.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([2741]);
    const line = missing?.diagnostics[0]?.line ?? 0;
    expect(missing?.lines[line - 2]?.trim()).toBe(
      `{/* apps/docs/src/missing/page.mdx:${String(TABLE_LINE)} */}`
    );
  });

  it("reports a bad prop after a multi-line attribute on the line under the page's comment", () => {
    const multiLine = checked.get(checkOf("multi-line/page.mdx"));
    expect(multiLine?.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([2322]);
    const line = multiLine?.diagnostics[0]?.line ?? 0;
    expect(multiLine?.lines[line - 2]?.trim()).toBe("{/* apps/docs/src/multi-line/page.mdx:3 */}");
  });

  it("reports a bad prop on a registered component on the line under the page's comment", () => {
    const registered = checked.get(checkOf("registered/page.mdx"));
    expect(registered?.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([2322]);
    const line = registered?.diagnostics[0]?.line ?? 0;
    expect(registered?.lines[line - 2]?.trim()).toBe("{/* apps/docs/src/registered/page.mdx:3 */}");
  });

  it("leaves a stale check the entry does not import out of the program", () => {
    expect(checked.has(STALE_CHECK)).toBe(false);
  });
});

describe("mdxTypeChecks from the read phase", () => {
  let src = "";
  afterAll(() => {
    rmSync(src, { recursive: true, force: true });
  });

  it("builds each check from the text the read phase holds, not the file on disk", () => {
    // Oracle: the text handed to the read phase, written out by hand. Generation writes files
    // between its read phase and the checks, so a check that read the disk again could hold text
    // the MDX check never saw.
    src = mkdtempSync(path.join(tmpdir(), "mdx-type-checks-"));
    const page = path.join(src, "widgets", "page.mdx");
    mkdirSync(path.dirname(page), { recursive: true });
    writeFileSync(page, '<ComponentIntro slug="on-disk" />\n');
    const read = new Map([[page, '<ComponentIntro slug="read" />\n']]);
    const { checks } = mdxTypeChecks(Effect.runSync(readMdxFiles(src, read)), new Set(["ComponentIntro"]));
    expect(checks.map(({ file }) => file)).toEqual([checkOf("widgets/page.mdx")]);
    expect(checks[0]?.source).toContain('slug={"read"}');
    expect(checks[0]?.source).not.toContain("on-disk");
  });
});

describe("mdxTypeCheck's module", () => {
  const FILE = "app/(docs)/handbook/widgets/page.mdx";

  it("renders an import written inside an element at the top of the module, as the MDX compiler hoists it", () => {
    const source = ["<Demo>", "", 'import { Pill } from "./pill";', "", "<Pill />", "", "</Demo>", ""].join(
      "\n"
    );

    const lines = mdxTypeCheck({ source, file: FILE }, new Set(["Demo"])).source.split("\n");

    const importLine = lines.findIndex((line) => line.includes('import { Pill } from "'));
    const component = lines.findIndex((line) => line.startsWith("export function"));
    expect(importLine).toBeGreaterThan(-1);
    expect(importLine).toBeLessThan(component);
  });

  it("keeps an import's bindings as written and rebases its path, trailing slash included", () => {
    // Oracle: the check's folder, generated/mdx-type-checks/app/(docs)/handbook/widgets, is six
    // folders under src, so the page's `./item/` is six `..` and the page's folder from the check.
    const source = 'import Item, { Part as Piece } from "./item/";\n\n<Item />\n';

    const check = mdxTypeCheck({ source, file: FILE }, new Set()).source;

    expect(check).toContain(
      'import Item, { Part as Piece } from "../../../../../../app/(docs)/handbook/widgets/item/";'
    );
  });

  it("keeps a paragraph that holds a no-break space beside its elements, and unwraps one that holds only spaces", () => {
    // Oracle: MDX unwraps a paragraph only when everything besides elements and expressions is HTML
    // whitespace, which U+00A0 is not.
    const kept = mdxTypeCheck({ source: "&nbsp;<A /> <B />\n", file: FILE }, new Set()).source;
    const unwrapped = mdxTypeCheck({ source: "<A /> <B />\n", file: FILE }, new Set()).source;

    expect(kept).toContain("<p>");
    expect(unwrapped).not.toContain("<p>");
  });
});
