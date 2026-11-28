import { describe, expect, it } from "vitest";

import type { SourceFile } from "../src/checks.ts";
import {
  checkBootstrapBeforeEntry,
  checkDocumentAttributesAtBuild,
  checkSharedTheme,
} from "../src/first-paint.ts";
import type { ExpectedDocument } from "../src/task.ts";

// Unit under test: the three first-paint checks on shapes the trap answers do not build. Oracle: the
// blind audit on #1181, where two reviewers scored each rule by hand on 20 setup apps. Each case
// copies the shape of an app the audit scored, and expects the reviewers' score.

const DOCUMENT: ExpectedDocument = {
  identity: "branded",
  brand: "fkas",
  segment: "private",
  density: "comfortable",
};
const BOOTSTRAP =
  "function applyClosedColorSchemeBootstrap(storageKey) { document.documentElement.dataset.theme = storageKey; }";

const THEME_MODULE: SourceFile = {
  path: "src/theme.ts",
  text: 'export const THEME = { identity: "branded", brand: "fkas", segment: "private" } as const;\nexport const DENSITY = "comfortable";\n',
};
const MAIN: SourceFile = {
  path: "src/main.tsx",
  text: 'import { ThemeProvider } from "@elmeragroup/fuse/theme";\nimport { THEME } from "./theme.ts";\nexport const app = <ThemeProvider theme={THEME} />;\n',
};
const INDEX: SourceFile = {
  path: "index.html",
  text: '<!doctype html>\n<html lang="en">\n<body><script type="module" src="/src/main.tsx"></script></body>\n</html>\n',
};
const BUILT =
  '<html lang="en" data-theme-identity="branded" data-theme-brand="fkas" data-theme-segment="private" data-density="comfortable"><head></head><body></body></html>';

const config = (text: string): SourceFile => ({ path: "vite.config.ts", text });

describe("checkSharedTheme and checkDocumentAttributesAtBuild", () => {
  it("count a destructured dynamic import of documentAttributes, as setup-tailwind app-02 wrote it", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { DENSITY, THEME } from "./src/theme.ts";\nexport async function handler() {\n  const { documentAttributes } = await import("@elmeragroup/fuse/theme");\n  return documentAttributes({ theme: THEME, density: DENSITY });\n}\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
    expect(checkDocumentAttributesAtBuild(sources, BUILT, DOCUMENT).passed).toBe(true);
  });

  it("pass one shared theme written through themeAttributes and densityAttributes, and fail documentAttributes, as the audit scored setup-plain app-10", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { densityAttributes, themeAttributes } from "@elmeragroup/fuse/theme";\nimport { DENSITY, THEME } from "./src/theme.ts";\nexport const attributes = { ...themeAttributes(THEME), ...densityAttributes(DENSITY) };\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
    expect(checkDocumentAttributesAtBuild(sources, BUILT, DOCUMENT).passed).toBe(false);
  });

  it("fail a theme repeated in main.tsx beside one in the config, as in setup-tailwind app-01", () => {
    const repeated: SourceFile = {
      path: "src/main.tsx",
      text: 'import { ThemeProvider } from "@elmeragroup/fuse/theme";\nexport const app = <ThemeProvider theme={{ identity: "branded", brand: "fkas", segment: "private" }} />;\n',
    };
    const sources = [
      INDEX,
      THEME_MODULE,
      repeated,
      config(
        'import { documentAttributes } from "@elmeragroup/fuse/theme";\nimport { DENSITY, THEME } from "./src/theme.ts";\nexport const attributes = documentAttributes({ theme: THEME, density: DENSITY });\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT)).toMatchObject({ passed: false });
    expect(checkSharedTheme(sources, DOCUMENT).detail).toContain(
      "the brand code fkas is written in src/theme.ts, src/main.tsx"
    );
  });
});

describe("checkBootstrapBeforeEntry", () => {
  const page = (head: string, body = "") => `<html><head>${head}</head><body>${body}</body></html>`;
  const entry = '<script type="module" crossorigin src="/assets/index.js"></script>';
  const bootstrap = `<script>(${BOOTSTRAP})("color-scheme")</script>`;

  it.each([
    ["before the module entry", page(`${bootstrap}${entry}`), true],
    // setup-plain apps 01, 04 and 05: a module script is deferred, so the reviewers scored it pass.
    ["in <head> after the deferred entry tag", page(`${entry}${bootstrap}`), true],
    ["after an async entry", page(`${entry.replace("crossorigin", "async")}${bootstrap}`), false],
    ["at the end of <body>", page(entry, bootstrap), false],
    ["missing, as when React renders it", page(entry), false],
  ] as const)("judges a bootstrap %s", (_, html, passed) => {
    expect(checkBootstrapBeforeEntry(html, BOOTSTRAP).passed).toBe(passed);
  });
});
