import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { demoLocations, readDemoSource } from "../src/lib/demo-source";

describe("demo source read at render time", () => {
  it("reads the authored demo file verbatim", () => {
    const demo = readDemoSource({ route: "components/button", file: "button-outline.tsx" });
    expect(demo.source).toContain('"use client"');
    expect(demo.source).toContain('from "@elmeragroup/fuse/button"');
    expect(demo.source.endsWith("\n")).toBe(false);
  });

  it("throws with the path it looked for when the page names a demo that does not exist", () => {
    expect(() => readDemoSource({ route: "components/button", file: "button-no-such-demo.tsx" })).toThrow(
      "apps/docs/src/app/(docs)/components/button/demos/button-no-such-demo.tsx does not exist"
    );
  });
});

/** A hand-built `(docs)` tree, whose files are all empty. */
const ROUTES_TREE = [
  "components/widget/page.mdx",
  "components/widget/demos/widget-default.tsx",
  "components/widget/guidelines/page.mdx",
  "components/widget/guidelines/demos/widget-states.tsx",
  "blocks/shell/page.tsx",
  "blocks/shell/demos/shell-data.ts",
  "blocks/shell/demos/notes.md",
  "patterns/_draft/page.mdx",
  "patterns/_draft/demos/draft-flow.tsx",
  "(beta)/patterns/trial/page.mdx",
  "(beta)/patterns/trial/demos/trial-flow.tsx",
  "patterns/orphan/demos/orphan-flow.tsx",
  "patterns/loading/@aside/page.tsx",
  "patterns/loading/@aside/demos/aside-flow.tsx",
];

/** Where the docs app keeps its `(docs)` route group, under its working directory. */
const ROUTES_DIR = "src/app/(docs)";

/**
 * Writes {@link ROUTES_TREE} into the `(docs)` route group of a temporary app folder, runs `check`
 * with that folder, then removes it.
 */
async function withRoutesTree(check: (appRoot: string) => void | Promise<void>): Promise<void> {
  const appRoot = mkdtempSync(path.join(tmpdir(), "demo-locations-"));
  try {
    for (const file of ROUTES_TREE) {
      const target = path.join(appRoot, ROUTES_DIR, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, "");
    }
    await check(appRoot);
  } finally {
    rmSync(appRoot, { recursive: true, force: true });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("demo source locations", () => {
  // Unit under test: which demo files the source route publishes. Oracle: a hand-built route tree
  // and Next.js's routing rules, with the published locations written out by hand.
  it("lists the demos beside a page, under its href in a route group, and none under a private folder, a slot or a page-less folder", async () => {
    await withRoutesTree((appRoot) => {
      expect(demoLocations(path.join(appRoot, ROUTES_DIR))).toEqual([
        { route: "blocks/shell", file: "shell-data.ts" },
        { route: "components/widget", file: "widget-default.tsx" },
        { route: "components/widget/guidelines", file: "widget-states.tsx" },
        { route: "patterns/trial", file: "trial-flow.tsx" },
      ]);
    });
  });

  // Unit under test: the folder a page's source links and demo paths name, read through the call the
  // page header, the demo footer and the source route make. Oracle: the same tree, where the route
  // group folder `(beta)` holds the page that `/patterns/trial` publishes. The module finds the
  // `(docs)` group under the working directory once it loads, so the test points the working
  // directory at the fixture app and loads a fresh copy.
  it("finds a page's folder inside a route group, and keeps the href of a page it does not publish", async () => {
    await withRoutesTree(async (appRoot) => {
      vi.spyOn(process, "cwd").mockReturnValue(appRoot);
      vi.resetModules();
      const { pageFolder } = await import("../src/lib/demo-source");
      expect(pageFolder("patterns/trial")).toBe("(beta)/patterns/trial");
      expect(pageFolder("components/widget/guidelines")).toBe("components/widget/guidelines");
      expect(pageFolder("patterns/orphan")).toBe("patterns/orphan");
    });
  });
});
