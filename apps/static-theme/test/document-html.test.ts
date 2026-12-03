import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { describe, expect, it } from "vitest";

import {
  DOCUMENT_BRAND,
  INJECTED_BOOTSTRAP_SOURCE_KEY,
  bootstrapScripts,
  isClassicScript,
  moduleScriptIndex,
  readDocumentBrand,
  readDocumentDensity,
} from "./html";

const fixtureRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function readFixtureFile(relativePath: string): string {
  // oxlint-disable-next-line tests/no-source-reading-tests -- host first-paint contract: the static host's sources render no color-scheme bootstrap through the client graph, beside the built HTML this also reads
  return readFileSync(path.join(fixtureRoot, relativePath), "utf8");
}

function expectHostFirstPaintHtml(html: string, expectedBrand = DOCUMENT_BRAND): void {
  expect(readDocumentBrand(html)).toEqual(expectedBrand);
  expect(readDocumentDensity(html)).toBe("dense");

  const bootstraps = bootstrapScripts(html);
  expect(bootstraps).toHaveLength(1);
  const bootstrap = bootstraps[0];
  expect(bootstrap).toBeDefined();
  expect(bootstrap && isClassicScript(bootstrap.attrs)).toBe(true);
  expect(bootstrap?.attrs).not.toMatch(/\stype=/i);
  expect(html).not.toContain(INJECTED_BOOTSTRAP_SOURCE_KEY);

  expect(html).toMatch(/background:\s*var\(--background\)/);
  expect(html).toMatch(/rel="stylesheet"/);
}

describe("static theme built HTML", () => {
  // first-paint.browser.test.ts runs the forced-dark document's bootstrap and checks the forced manifest.
  it.each(["dist/index.html", "dist/forced-dark.html"])(
    "stamps brand attributes and one classic bootstrap in %s",
    (relativePath) => {
      expectHostFirstPaintHtml(readFixtureFile(relativePath));
    }
  );

  // first-paint.browser.test.ts checks index.html's order through the browser's parser; it does not
  // parse the forced-dark entry.
  it("puts the bootstrap before the module entry in dist/forced-dark.html", () => {
    const html = readFixtureFile("dist/forced-dark.html");
    const bootstrapStart = bootstrapScripts(html)[0]?.start ?? -1;
    const moduleIndex = moduleScriptIndex(html);
    expect(moduleIndex).toBeGreaterThan(-1);
    expect(bootstrapStart).toBeGreaterThan(-1);
    expect(bootstrapStart).toBeLessThan(moduleIndex);
  });

  it.each(["data-theme-brand", "data-theme-identity", "data-theme-segment", "data-density"])(
    "fails the build when index.html already carries %s",
    async (name) => {
      // .scratch/ is gitignored, so the directory leaves Turbo's input hash alone.
      await mkdir(path.join(fixtureRoot, ".scratch"), { recursive: true });
      const root = await mkdtemp(path.join(fixtureRoot, ".scratch", "attributes-"));
      try {
        await writeFile(path.join(root, "main.js"), "export {};\n");
        await writeFile(
          path.join(root, "index.html"),
          `<!doctype html><html lang="en" ${name}="x"><head></head><body><script type="module" src="./main.js"></script></body></html>`
        );
        await expect(
          build({
            configFile: path.join(fixtureRoot, "vite.config.ts"),
            logLevel: "silent",
            // A string input replaces the config's entry map; an object would merge with it.
            build: { write: false, rollupOptions: { input: path.join(root, "index.html") } },
          })
        ).rejects.toThrow("index.html needs an <html> tag without Fuse's attributes");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    }
  );

  it("does not render the bootstrap through the client graph", () => {
    for (const relativePath of [
      "src/main.tsx",
      "src/forced-dark.tsx",
      "src/comfortable.tsx",
      "src/render.tsx",
      "src/app.tsx",
    ] as const) {
      const source = readFixtureFile(relativePath);
      expect(source).not.toMatch(/\bColorSchemeScript\b/);
      expect(source).not.toContain("colorSchemeScriptSource");
      expect(source).not.toContain("injectColorSchemeScript={true}");
      expect(source).not.toContain("dangerouslySetInnerHTML");
    }
    expect(readFixtureFile("src/render.tsx")).toContain("injectColorSchemeScript={false}");
  });
});
