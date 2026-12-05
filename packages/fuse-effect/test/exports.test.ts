import { NodeServices } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { generatedExports, writeExports } from "../scripts/exports";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));

const run = <A, E>(effect: Effect.Effect<A, E, NodeServices.NodeServices>) =>
  Effect.runPromiseExit(effect.pipe(Effect.provide(NodeServices.layer)));

// Unit under test: the committed root barrel and `package.json#exports`. Oracle: the same files
// generated afresh from the entries in `src`, so an entry added without `generate:exports` fails.
describe("generated exports", () => {
  it("holds the root barrel and the package exports generated from the entries", async () => {
    const exit = await run(generatedExports(packageRoot));
    if (!Exit.isSuccess(exit)) throw new Error(`generation failed: ${String(exit.cause)}`);
    // oxlint-disable-next-line tests/no-source-reading-tests -- the committed barrel must match a fresh one
    expect(readFileSync(join(packageRoot, "src/index.ts"), "utf8")).toBe(exit.value.barrel);
    expect(readFileSync(join(packageRoot, "package.json"), "utf8")).toBe(exit.value.manifest);
  });
});

/** A package with one entry, `src/meter.ts`, holding `entry`, and `manifest` as its package.json. */
function fixturePackage(entry: string, manifest: string) {
  const directory = mkdtempDisposableSync(join(tmpdir(), "fuse-effect-exports-"));
  mkdirSync(join(directory.path, "src"));
  writeFileSync(join(directory.path, "src/meter.ts"), entry);
  writeFileSync(join(directory.path, "package.json"), manifest);
  return directory;
}

describe("the export generator", () => {
  it("names every declarator of one exported declaration", async () => {
    using fixture = fixturePackage("export const Low = 1, High = 2;\n", '{ "name": "fixture" }\n');
    const exit = await run(generatedExports(fixture.path));
    if (!Exit.isSuccess(exit)) throw new Error(`generation failed: ${String(exit.cause)}`);
    expect(exit.value.barrel).toContain('export { High, Low } from "./meter";');
  });

  it("writes neither file when the manifest does not parse", async () => {
    using fixture = fixturePackage("export const Low = 1;\n", "[]\n");
    const exit = await run(writeExports(fixture.path));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(existsSync(join(fixture.path, "src/index.ts"))).toBe(false);
    expect(readFileSync(join(fixture.path, "package.json"), "utf8")).toBe("[]\n");
  });
});
