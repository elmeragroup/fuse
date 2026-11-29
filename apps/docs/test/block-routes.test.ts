import * as Result from "effect/Result";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { readBlockRoutes } from "../scripts/lib/block-routes.ts";

// Unit under test: the reader behind the app shell page's route table and its markdown twin. Oracle:
// the hand-written rows below, for a page list and preview route files planted in a temporary block.
// The page tells a reader to copy each row, so a route the reader cannot read fails the read instead
// of dropping a row, adding one or naming the wrong component.

let root = "";

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** A preview route file that imports `imports` and renders `<${renders} />`. */
function routeFile(imports: string, renders: string): string {
  return `import type { ReactElement } from "react";
${imports}

export default function Page(): ReactElement {
  return <${renders} />;
}
`;
}

/** A block whose `app-config.ts` declares `pageList`, with a preview route file for each route. */
function blockWith(pageList: string, routeFiles: Readonly<Record<string, string>>) {
  root = mkdtempSync(path.join(tmpdir(), "docs-block-routes-"));
  const demos = path.join(root, "demos");
  const preview = path.join(root, "preview");
  mkdirSync(demos);
  writeFileSync(path.join(demos, "app-config.ts"), pageList);
  for (const file of ["overview-page.tsx", "settings-page.tsx"]) writeFileSync(path.join(demos, file), "");
  for (const [route, source] of Object.entries(routeFiles)) {
    mkdirSync(path.join(preview, route), { recursive: true });
    writeFileSync(path.join(preview, route, "page.tsx"), source);
  }
  return {
    demos: { absolute: demos, repoPath: "blocks/example/demos" },
    preview: { absolute: preview, repoPath: "blocks/example/preview" },
  };
}

const PREVIEW_FILES = {
  "": routeFile('import { OverviewPage } from "../demos/overview-page";', "OverviewPage"),
  settings: routeFile('import { SettingsPage } from "../../demos/settings-page";', "SettingsPage"),
};

const OVERVIEW_ROW = {
  route: "/",
  label: "Overview",
  pageFile: "app/(app)/page.tsx",
  component: "OverviewPage",
  file: "overview-page.tsx",
};

const SETTINGS_ROW = {
  route: "/settings",
  label: "Settings",
  pageFile: "app/(app)/settings/page.tsx",
  component: "SettingsPage",
  file: "settings-page.tsx",
};

/** The failure message of a read that must fail. */
function failureOf(result: ReturnType<typeof readBlockRoutes>): string {
  if (Result.isSuccess(result)) throw new Error("the read succeeded");
  return result.failure.message;
}

describe("block routes", () => {
  it("reads each page's route and label, and the component its preview route renders", () => {
    const sources = blockWith(
      `const PAGE_DEFINITIONS = [
  { route: "", label: "Overview", group: "Portfolio" },
  { route: "/settings", label: "Settings", group: "Account" },
] as const satisfies readonly object[];
`,
      PREVIEW_FILES
    );

    expect(readBlockRoutes(sources)).toEqual(Result.succeed([OVERVIEW_ROW, SETTINGS_ROW]));
  });

  it("fails on a route written as a constant", () => {
    const sources = blockWith(
      `const SETTINGS_ROUTE = "/settings";
const PAGE_DEFINITIONS = [
  { route: "", label: "Overview" },
  { route: SETTINGS_ROUTE, label: "Settings" },
] as const;
`,
      PREVIEW_FILES
    );

    expect(failureOf(readBlockRoutes(sources))).toBe(
      "blocks/example/demos/app-config.ts:4: the page's route is Identifier, where a string literal is expected"
    );
  });

  it("reads no row from a commented-out route and label", () => {
    const sources = blockWith(
      `const PAGE_DEFINITIONS = [
  { route: "", label: "Overview" },
  // { route: "/settings", label: "Account" },
  { route: "/settings", label: "Settings" },
];
`,
      PREVIEW_FILES
    );

    expect(readBlockRoutes(sources)).toEqual(Result.succeed([OVERVIEW_ROW, SETTINGS_ROW]));
  });

  it("names the component an aliased import renders, not one a comment imports", () => {
    const sources = blockWith(
      `const PAGE_DEFINITIONS = [{ route: "/settings", label: "Settings" }];
`,
      {
        settings: routeFile(
          `// import { OverviewPage } from "../../demos/overview-page";
import { SettingsPage as Screen } from "../../demos/settings-page";`,
          "Screen"
        ),
      }
    );

    expect(readBlockRoutes(sources)).toEqual(Result.succeed([SETTINGS_ROW]));
  });

  it("fails with its location on a page whose shape it does not know", () => {
    const sources = blockWith(
      `const SHARED = { group: "Portfolio" };
const PAGE_DEFINITIONS = [
  { route: "", label: "Overview" },
  { route: "/settings", label: "Settings", ...SHARED },
];
`,
      PREVIEW_FILES
    );

    expect(failureOf(readBlockRoutes(sources))).toBe(
      "blocks/example/demos/app-config.ts:4: a page spreads another object, so its route and label cannot be read"
    );
  });
});
