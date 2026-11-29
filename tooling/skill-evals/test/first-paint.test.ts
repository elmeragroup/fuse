import { describe, expect, it } from "vitest";

import type { SourceFile } from "../src/checks.ts";
import { checkSharedTheme } from "../src/first-paint.ts";
import type { ExpectedDocument } from "../src/task.ts";

// Unit under test: the shared-theme check, the one first-paint rule read from source, on shapes the
// trap answers do not build. Oracle: the blind audit on #1181, where two reviewers scored the rule
// by hand on 20 setup apps, and the review of #1202. Each case copies the shape of an app they
// scored, and expects their score. The other two rules are behavior, and the browser suite holds
// their cases.

const DOCUMENT: ExpectedDocument = {
  identity: "branded",
  brand: "fkas",
  segment: "private",
  density: "comfortable",
};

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

const config = (text: string): SourceFile => ({ path: "vite.config.ts", text });

describe("checkSharedTheme", () => {
  it("counts a destructured dynamic import of documentAttributes, as setup-tailwind app-02 wrote it", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { DENSITY, THEME } from "./src/theme.ts";\nexport async function handler() {\n  const { documentAttributes } = await import("@elmeragroup/fuse/theme");\n  return documentAttributes({ theme: THEME, density: DENSITY });\n}\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
  });

  it("counts a namespace bound to a dynamic import, as a #1202 reviewer wrote it", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { DENSITY, THEME } from "./src/theme.ts";\nexport async function handler() {\n  const fuseTheme = await import("@elmeragroup/fuse/theme");\n  return fuseTheme.documentAttributes({ theme: THEME, density: DENSITY });\n}\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
  });

  it("counts a call on the awaited import itself", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { DENSITY, THEME } from "./src/theme.ts";\nexport const handler = async () =>\n  (await import("@elmeragroup/fuse/theme")).documentAttributes({ theme: THEME, density: DENSITY });\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
  });

  it("passes one shared theme written through themeAttributes and densityAttributes, as the audit scored setup-plain app-10", () => {
    const sources = [
      INDEX,
      THEME_MODULE,
      MAIN,
      config(
        'import { densityAttributes, themeAttributes } from "@elmeragroup/fuse/theme";\nimport { DENSITY, THEME } from "./src/theme.ts";\nexport const attributes = { ...themeAttributes(THEME), ...densityAttributes(DENSITY) };\n'
      ),
    ];
    expect(checkSharedTheme(sources, DOCUMENT).passed).toBe(true);
  });

  it("fails a theme repeated in main.tsx beside one in the config, as in setup-tailwind app-01", () => {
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
