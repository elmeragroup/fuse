import * as Effect from "effect/Effect";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { discoverGuidancePages } from "../scripts/lib/guidance-pages.ts";
import { publishedRoutes, routeInventory } from "../scripts/lib/routes.ts";

const PATTERN =
  "---\ntitle: Account switching\ndescription: Moving between accounts.\ncovers: [button]\n---\n";

let root = "";
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** A fixture route tree with each file written, empty unless `sources` gives its text. */
function tree(files: readonly string[], sources: ReadonlyMap<string, string> = new Map()): void {
  root = mkdtempSync(path.join(tmpdir(), "published-routes-"));
  for (const file of files) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), sources.get(file) ?? "");
  }
}

// Unit under test: the route inventory, which the publication scan and guidance discovery read.
// Oracle: a hand-built route tree and Next.js's routing rules, with the published hrefs written
// out by hand.
describe("published routes", () => {
  it("lists a page under every extension Next.js routes, and none under a private folder or a slot", () => {
    tree([
      "(docs)/foundations/theming/page.mdx",
      "(docs)/handbook/tokens/page.tsx",
      "(docs)/drafts/typed/page.ts",
      "(docs)/drafts/plain/page.js",
      "(docs)/drafts/jsx/page.jsx",
      "(docs)/(beta)/trial/page.mdx",
      "(docs)/_private/hidden/page.mdx",
      "(docs)/patterns/_draft/page.mdx",
      "(docs)/patterns/loading/page.mdx",
      "(docs)/patterns/loading/@aside/page.tsx",
      "(docs)/handbook/notes/README.md",
      "(studio)/studio/page.tsx",
    ]);
    const inventory = Effect.runSync(
      routeInventory([path.join(root, "(docs)"), path.join(root, "(studio)")])
    );
    expect(publishedRoutes(inventory)).toEqual([
      "/drafts/jsx",
      "/drafts/plain",
      "/drafts/typed",
      "/foundations/theming",
      "/handbook/tokens",
      "/patterns/loading",
      "/studio",
      "/trial",
    ]);
  });
});

describe("guidance discovery", () => {
  it("finds a pattern inside a route group, and ignores a private draft and a slot's page", () => {
    tree(
      [
        "(docs)/patterns/(library)/account-switching/page.mdx",
        "(docs)/patterns/_draft/page.mdx",
        "(docs)/patterns/loading/@aside/page.mdx",
      ],
      new Map([
        ["(docs)/patterns/(library)/account-switching/page.mdx", PATTERN],
        // Frontmatter that breaks every rule: a page discovery read would add a problem.
        ["(docs)/patterns/_draft/page.mdx", "no frontmatter"],
        ["(docs)/patterns/loading/@aside/page.mdx", "no frontmatter"],
      ])
    );
    const discovery = Effect.runSync(
      Effect.flatMap(routeInventory([path.join(root, "(docs)")]), (inventory) =>
        discoverGuidancePages(new Set(["button"]), inventory)
      )
    );
    expect(discovery.problems).toEqual([]);
    expect(discovery.pages.map(({ href, route }) => ({ href, route }))).toEqual([
      { href: "/patterns/account-switching", route: { kind: "pattern", slug: "account-switching" } },
    ]);
  });
});
