import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { barrelSource, manifestSource } from "../scripts/exports";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));

// Unit under test: the committed root barrel and `package.json#exports`. Oracle: the same files
// generated afresh from the entries in `src`, so an entry added without `generate:exports` fails.
describe("generated exports", () => {
  it("holds the root barrel generated from the entries", () => {
    // oxlint-disable-next-line tests/no-source-reading-tests -- the committed barrel must match a fresh one
    expect(readFileSync(new URL("../src/index.ts", import.meta.url), "utf8")).toBe(barrelSource(packageRoot));
  });

  it("holds the package exports generated from the entries", () => {
    expect(readFileSync(new URL("../package.json", import.meta.url), "utf8")).toBe(
      manifestSource(packageRoot)
    );
  });
});
