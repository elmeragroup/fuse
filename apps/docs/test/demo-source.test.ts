import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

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

describe("demo source locations", () => {
  // Unit under test: which demo files the source route publishes. Oracle: a hand-built route tree
  // and Next.js's routing rules, with the published locations written out by hand.
  it("lists the demos beside a page, under its href in a route group, and none under a private folder, a slot or a page-less folder", () => {
    const root = mkdtempSync(path.join(tmpdir(), "demo-locations-"));
    const write = (file: string) => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "");
    };
    try {
      for (const file of [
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
      ]) {
        write(file);
      }
      expect(demoLocations(root)).toEqual([
        { route: "blocks/shell", file: "shell-data.ts" },
        { route: "components/widget", file: "widget-default.tsx" },
        { route: "components/widget/guidelines", file: "widget-states.tsx" },
        { route: "patterns/trial", file: "trial-flow.tsx" },
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
