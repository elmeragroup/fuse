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

  it("fails on a computed key, which could set a page's route after its literal", () => {
    const sources = blockWith(
      `const FIELDS = { route: "route" } as const;
const PAGE_DEFINITIONS = [
  { route: "/settings", label: "Settings", [FIELDS.route]: "/account" },
];
`,
      PREVIEW_FILES
    );

    expect(failureOf(readBlockRoutes(sources))).toBe(
      "blocks/example/demos/app-config.ts:3: a page has a computed key, so its route and label cannot be read"
    );
  });

  it("fails on a route with no leading slash, and on a route named twice", () => {
    const unslashed = blockWith(
      `const PAGE_DEFINITIONS = [{ route: "settings", label: "Settings" }];\n`,
      PREVIEW_FILES
    );
    expect(failureOf(readBlockRoutes(unslashed))).toBe(
      'blocks/example/demos/app-config.ts:1: names the route "settings", where "" for the home page or a path such as "/settings" is expected'
    );

    const twice = blockWith(
      `const PAGE_DEFINITIONS = [
  { route: "/settings", label: "Settings" },
  { route: "/settings", label: "Account" },
];
`,
      PREVIEW_FILES
    );
    expect(failureOf(readBlockRoutes(twice))).toBe(
      'blocks/example/demos/app-config.ts:3: names the route "/settings" a second time'
    );
  });

  it("fails on a second page rendered under a local name, and on a default that is a re-export", () => {
    const aliased = blockWith(`const PAGE_DEFINITIONS = [{ route: "/settings", label: "Settings" }];\n`, {
      settings: `import { OverviewPage } from "../../demos/overview-page";
import { SettingsPage } from "../../demos/settings-page";

export default function Page() {
  const Screen = OverviewPage;
  return (
    <>
      <Screen />
      <SettingsPage />
    </>
  );
}
`,
    });
    expect(failureOf(readBlockRoutes(aliased))).toBe(
      "blocks/example/preview/settings/page.tsx:8: the default export renders <Screen>, which the file does not import, so the page it stands for cannot be read"
    );

    const reexported = blockWith(`const PAGE_DEFINITIONS = [{ route: "/settings", label: "Settings" }];\n`, {
      settings: `import { SettingsPage } from "../../demos/settings-page";

export { SettingsPage as default };
`,
    });
    expect(failureOf(readBlockRoutes(reexported))).toBe(
      "blocks/example/preview/settings/page.tsx:3: exports another binding as its default, where a function that renders the page is expected"
    );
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
