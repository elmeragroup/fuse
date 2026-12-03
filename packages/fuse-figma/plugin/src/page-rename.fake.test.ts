/**
 * A kit page whose name the kit changed while its key stayed, on the in-memory file in
 * `fake-figma.ts`, through Apply. Unit under test: `planPages` in `pages.ts`. Oracle, written by
 * hand: a page that still carries a name the spec lists in `formerNames` takes the spec's name, and a
 * page a designer named otherwise keeps that name. Either way the page is the one the key finds.
 */
import { describe, expect, it } from "vitest";

import type { KitSpec } from "../../src/components/kit-spec.ts";
import { applyTo, fixture, KIT } from "./button-kit-fixture.ts";
import { keyOf } from "./identity.ts";

/** The Button kit, its page renamed from `Old components`. */
const RENAMED: KitSpec = {
  ...KIT,
  pages: [{ key: "page", name: "Fuse components", formerNames: ["Old components"] }],
};

/**
 * The kit pages after an Apply, once the file's page was named `before`: each one's name, and
 * whether it is the page the file held before, so a rename in place keeps its id.
 */
async function pagesAfterApply(before: string): Promise<readonly (readonly [string, boolean])[]> {
  const { file } = fixture("Roboto");
  const page = file.figma.root.children.find((node) => keyOf(node) === "page");
  if (page === undefined) throw new Error("the fixture holds no kit page");
  page.name = before;
  const { id } = page;
  await applyTo(file, RENAMED);
  return file.figma.root.children
    .filter((node) => keyOf(node) === "page")
    .map((node) => [node.name, node.id === id] as const);
}

describe("a kit page the kit renamed", () => {
  it("takes the new name in place where it still carries a former one", async () => {
    expect(await pagesAfterApply("Old components")).toEqual([["Fuse components", true]]);
  });

  it("keeps a name a designer gave it, and the page", async () => {
    expect(await pagesAfterApply("Our components")).toEqual([["Our components", true]]);
  });
});
