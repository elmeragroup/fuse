import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const fixtureRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const HANDBOOK_PAGE = "../docs/src/app/(docs)/foundations/theming/page.mdx";

function readSource(relativePath: string): string {
  // oxlint-disable-next-line tests/no-source-reading-tests -- docs contract: the fixture's first-paint plugin is the Vite recipe the theming handbook prints
  return readFileSync(path.join(fixtureRoot, relativePath), "utf8");
}

// The plugin code: from the attribute regex through the closing brace of `fuseFirstPaint`.
function pluginLines(source: string): Array<string> {
  const lines = source.split("\n").map((line) => line.trimEnd());
  const start = lines.findIndex((line) => line.startsWith("const ATTRIBUTE = "));
  const declaration = lines.indexOf("function fuseFirstPaint(): Plugin {");
  const end = lines.indexOf("}", declaration);
  if (start === -1 || declaration < start || end === -1) {
    throw new Error("expected const ATTRIBUTE, then function fuseFirstPaint and its closing brace");
  }
  return lines.slice(start, end + 1);
}

// Whether the config's `plugins` array registers the plugin, outside a comment.
function registersPlugin(source: string): boolean {
  const plugins = /\bplugins: \[([^\]]*)\]/u.exec(source)?.[1] ?? "";
  const active = plugins.replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, "");
  return /\bfuseFirstPaint\(\)/u.test(active);
}

function handbookViteFence(): string {
  const fence = /```ts\n(\/\/ vite\.config\.ts\n[\s\S]*?)```/.exec(readSource(HANDBOOK_PAGE));
  if (fence?.[1] === undefined) {
    throw new Error(`expected a ts fence opening with "// vite.config.ts" in ${HANDBOOK_PAGE}`);
  }
  return fence[1];
}

// The fixture selects the density and color scheme options by HTML entry, which the recipe does
// not. The two copies may differ only in these lines and in the handler's `ctx` parameter.
const FIXTURE_ENTRY_LINES = [
  '        const density = ctx.filename.endsWith("comfortable.html") ? "comfortable" : DOCUMENT_DENSITY;',
  '        const colorScheme = ctx.filename.endsWith("forced-dark.html")',
  "          ? FORCED_DARK_COLOR_SCHEME",
  "          : DOCUMENT_COLOR_SCHEME;",
];

describe("static theme Vite config", () => {
  it("runs the plugin the theming handbook prints as its Vite recipe", () => {
    // Unit under test: the fuseFirstPaint plugin in vite.config.ts. Oracle: the vite.config.ts
    // fence at /foundations/theming#vite.
    const fixture = pluginLines(readSource("vite.config.ts"));
    const shared = fixture
      .filter((line) => !FIXTURE_ENTRY_LINES.includes(line))
      .map((line) => line.replace("handler(html, ctx) {", "handler(html) {"));

    const sync = `Sync vite.config.ts with the Vite recipe in ${HANDBOOK_PAGE}, then run the static-theme browser tests.`;
    const recipe = handbookViteFence();
    expect(shared, sync).toEqual(pluginLines(recipe));
    expect([registersPlugin(readSource("vite.config.ts")), registersPlugin(recipe)], sync).toEqual([
      true,
      true,
    ]);
  });
});
