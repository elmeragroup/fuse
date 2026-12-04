import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Node } from "typescript/ast";
import { isCallExpression, isIdentifier, isStringLiteral, isTemplateExpression } from "typescript/ast/is";
import { API } from "typescript/sync";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = join(here, "..");
const workspaceRoot = join(docsRoot, "../..");

function collectFiles(directory: string, prefix: string, suffix: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      if (entry.name === "generated" || entry.name === "node_modules") {
        continue;
      }
      files.push(...collectFiles(join(directory, entry.name), relative, suffix));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(suffix)) {
      files.push(relative);
    }
  }
  return files;
}

function srcCssFiles(): string[] {
  return collectFiles(join(docsRoot, "src"), "src", ".css").sort();
}

function srcTsFiles(): string[] {
  return [
    ...collectFiles(join(docsRoot, "src"), "src", ".ts"),
    ...collectFiles(join(docsRoot, "src"), "src", ".tsx"),
  ].sort();
}

/** Parse only the supplied sources; no library project or type checking is needed. */
function recipeSlotFailures(sources: readonly { file: string; source: string }[]): string[] {
  const api = new API();
  try {
    return sources.flatMap(({ file, source }) => {
      // createSourceFile parses outside any program, so no project, library or resolution runs.
      const retained = api.createSourceFile("/recipe.tsx", source);
      const parsed = retained.sourceFile;
      const failures: string[] = [];
      function inspectRecipe(node: Node): void {
        if (isTemplateExpression(node)) failures.push(`${file}: ${source.slice(node.pos, node.end).trim()}`);
        // A slot string carries utilities only; a leading PascalCase token is a marker class name.
        if (isStringLiteral(node) && /^[A-Z][a-z]/.test(node.text))
          failures.push(`${file}: marker class ${node.text}`);
        node.forEachChild(inspectRecipe);
      }
      function visit(node: Node): void {
        if (isCallExpression(node) && isIdentifier(node.expression) && node.expression.text === "tv") {
          for (const argument of node.arguments) inspectRecipe(argument);
          return;
        }
        node.forEachChild(visit);
      }
      try {
        visit(parsed);
      } finally {
        retained.dispose();
      }
      return failures;
    });
  } finally {
    api.close();
  }
}

const EXPORTED_CLASS_NAME = /export\s+(?:const|function|type|class)\s+\w*ClassName\b/;
const EXPORTED_TV_RECIPE = /export\s+const\s+\w+\s*=\s*tv\s*\(/;

/**
 * The utilities the docs migration retired, plus forced light/dark schemes. Neither is a
 * lint rule, and oxlint never lints MDX, so this test is their only guard there.
 */
const RETIRED_DOCS_UTILITY =
  /(?:bg|text|border|outline|ring|fill|stroke|font)-docs-(?:ink|body|sub|line|soft|code|required|rsc|sans|mono)\b|\bscheme-(?:light|dark)\b/;

/**
 * The palette utilities `elmera/no-primitive-colors` rejects. The rule guards TS/TSX at
 * lint time; oxlint never lints MDX, so this mirror is the MDX-only guard's vocabulary.
 * It tracks the rule's `TOKEN_RE` prefixes and `TAILWIND_COLOR_FAMILIES` table, and a
 * rule change that adds a family or utility must update this table in the same step.
 * `@elmeragroup/internal` does not export the vocabulary, so it is hand-maintained.
 */
const PRIMITIVE_PALETTE_UTILITY =
  /(?:(?:bg|border|text|ring(?:-offset)?|fill|stroke|placeholder|caret|accent|decoration|divide|outline|from|via|to))-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|slate|gray|zinc|neutral|stone|black|white)(?:-\d{2,3})?\b/;

/**
 * The component trees the retired-utility, recipe and `var()` checks read: the docs components and
 * the theme studio.
 */
const CHECKED_SOURCES = ["src/components/", "src/studio/"] as const;

function isCheckedSource(file: string): boolean {
  return CHECKED_SOURCES.some((prefix) => file.startsWith(prefix));
}

describe("docs Tailwind migration contract", () => {
  it("keeps globals.css as the Tailwind entry with the library and demo-stage imports", () => {
    const globals = readFileSync(join(docsRoot, "src/styles/globals.css"), "utf8");
    expect(globals).toContain('@import "tailwindcss";');
    expect(globals).toContain('@import "@elmeragroup/fuse/css";');
    expect(globals).toContain('@import "@elmeragroup/fuse/themes.css";');
    expect(globals).toContain('@import "@elmeragroup/fuse/chart.css";');
    expect(globals).toContain('@import "@elmeragroup/fuse/demo-stage-density.css";');
    expect(globals).toContain('@source "../../../../packages/fuse/src";');
    expect(globals).toContain('@source "../../src";');
    expect(globals).not.toContain("@apply");
    // Fuse owns the control metrics: the docs may read one (the landing's iOS zoom floor does)
    // but never declare one.
    expect(globals).not.toMatch(/--control-[\w-]+\s*:/);
  });

  it("keeps route and shared-component utilities on the library theme", () => {
    const inScope = (file: string): boolean => file.startsWith("src/app/(docs)/") || isCheckedSource(file);
    const mdxFiles = collectFiles(join(docsRoot, "src/app/(docs)"), "src/app/(docs)", ".mdx").filter(inScope);
    const failures = [
      // `elmera/no-primitive-colors` owns Tailwind palette utilities and arbitrary colour
      // literals in `apps/docs/src/**/*.{ts,tsx}` at lint time. This test owns the gaps
      // lint cannot see: the retired `-docs-*` names in TS/TSX and MDX, and `scheme-*` plus
      // the palette utilities in MDX, which oxlint does not lint. The mirror above carries
      // the palette vocabulary.
      ...srcTsFiles()
        .filter(inScope)
        .flatMap((file) =>
          // oxlint-disable-next-line tests/no-source-reading-tests -- docs theming contract: retired -docs-* utilities stay out of route and shared code, which elmera/no-primitive-colors does not cover
          RETIRED_DOCS_UTILITY.test(readFileSync(join(docsRoot, file), "utf8")) ? [file] : []
        ),
      ...mdxFiles.flatMap((file) => {
        const source = readFileSync(join(docsRoot, file), "utf8");
        return RETIRED_DOCS_UTILITY.test(source) || PRIMITIVE_PALETTE_UTILITY.test(source) ? [file] : [];
      }),
    ];
    expect(failures).toEqual([]);
  });

  it("owns exactly one stylesheet under src", () => {
    expect(srcCssFiles()).toEqual(["src/styles/globals.css"]);
  });

  it("does not export class-name constants or tv recipes", () => {
    const exported = srcTsFiles().flatMap((relative) => {
      // oxlint-disable-next-line tests/no-source-reading-tests -- docs styling contract: class strings stay private to their component, so no module exports a ClassName constant or a tv recipe
      const source = readFileSync(join(docsRoot, relative), "utf8");
      const hits: string[] = [];
      if (EXPORTED_CLASS_NAME.test(source)) {
        hits.push(`${relative}: exported ClassName`);
      }
      if (EXPORTED_TV_RECIPE.test(source)) {
        hits.push(`${relative}: exported tv recipe`);
      }
      return hits;
    });

    expect(exported).toEqual([]);
  });

  it("inlines complete utility literals in private tv recipes", () => {
    const sources = srcTsFiles()
      .filter(isCheckedSource)
      // oxlint-disable-next-line tests/no-source-reading-tests -- Tailwind source contract: recipe slots spell whole utilities, which Tailwind's scanner must find as literals
      .map((file) => ({ file, source: readFileSync(join(docsRoot, file), "utf8") }));
    expect(recipeSlotFailures(sources)).toEqual([]);
  });
});

describe("recipe interpolation guard", () => {
  it.each([
    [
      "allows static recipes alongside interpolated labels and unrelated API constants",
      [
        'const recipe = tv({ slots: { root: "flex", cell: `text-sm` } });',
        "const label = `Page ${name}`;",
        'const apiEndpoint = "/api/themes";',
      ].join("\n"),
      0,
    ],
    ["rejects interpolated recipe utilities", "tv({ slots: { root: `bg-${color}` } })", 1],
    ["rejects interpolated recipe utilities", "tv({ slots: { root: `bg-${state.color}` } })", 1],
    [
      "rejects interpolated recipe utilities",
      "tv({ variants: { active: { true: `text-${getColor()}` } } })",
      1,
    ],
  ] as const)("%s: %s", (_case, source, failures) => {
    expect(recipeSlotFailures([{ file: "recipe.tsx", source }])).toHaveLength(failures);
  });
});

const VAR_CALL = /var\(\s*(--[A-Za-z0-9_-]+)([^)]*)\)/g;

function definedCustomProperties(css: string): Set<string> {
  const names = new Set<string>();
  for (const match of css.matchAll(/(?:^|[\s;{])(--[A-Za-z0-9_-]+)\s*:/gm)) {
    names.add(match[1] ?? "");
  }
  names.delete("");
  return names;
}

function componentVarFailures(source: string, defined: Set<string>): string[] {
  const failures: string[] = [];
  VAR_CALL.lastIndex = 0;
  for (const match of source.matchAll(VAR_CALL)) {
    const name = match[1] ?? "";
    const rest = match[2] ?? "";
    if (defined.has(name) || rest.includes(",")) {
      continue;
    }
    failures.push(name);
  }
  return failures;
}

describe("docs component CSS variables", () => {
  it("references only defined custom properties", () => {
    const globals = readFileSync(join(docsRoot, "src/styles/globals.css"), "utf8");
    const fuseCss = readFileSync(join(workspaceRoot, "packages/fuse-core/src/styles/fuse.css"), "utf8");
    // The role vocabulary comes from the sheet the app actually imports, not from the
    // library's vitest snapshot: `turbo test` builds `@elmeragroup/fuse` first.
    const themesCss = readFileSync(
      createRequire(import.meta.url).resolve("@elmeragroup/fuse/themes.css"),
      "utf8"
    );
    const defined = new Set([
      ...definedCustomProperties(globals),
      ...definedCustomProperties(fuseCss),
      ...definedCustomProperties(themesCss),
    ]);

    // The docs' `next/font` loaders define the custom property each one's `variable` option names
    // on its class. Only the loader config counts, not code a page shows as an example.
    // oxlint-disable-next-line tests/no-source-reading-tests -- CSS-variable contract: next/font loaders define the variables their config names, which the reference check below must count
    const siteFonts = readFileSync(join(docsRoot, "src/components/site-fonts.ts"), "utf8");
    for (const match of siteFonts.matchAll(/\bvariable:\s*"(--[A-Za-z0-9_-]+)"/g)) {
      defined.add(match[1] ?? "");
    }

    const failures = srcTsFiles()
      .filter(isCheckedSource)
      .flatMap((relative) => {
        // oxlint-disable-next-line tests/no-source-reading-tests -- CSS-variable contract: every custom property docs code references is defined by globals.css, fuse.css, themes.css or the code itself
        const source = readFileSync(join(docsRoot, relative), "utf8");
        for (const match of source.matchAll(/\[(--[A-Za-z0-9_-]+):/g)) {
          defined.add(match[1] ?? "");
        }
        return componentVarFailures(source, defined).map((name) => `${relative}: ${name}`);
      });

    expect(failures, failures.join("\n")).toEqual([]);
  });
});
