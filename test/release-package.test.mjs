import * as Effect from "effect/Effect";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

import {
  loadPackAdapter,
  RELEASE_ADAPTER,
  publishReadiness,
  readWorkspacePackages,
  releasePackages,
  resolveRetryPackage,
} from "../scripts/release-package.ts";
import { asRecord } from "./json-object.mjs";
import { checkout, FUSE, FUSE_EFFECT, SHA } from "./release-checkout.mjs";
import { repoRoot } from "./repo-tree.mjs";

// Units under test: the release CLI's package selection, publish readiness and retry routing
// (scripts/release-package.ts). Oracles: the rules scripts/RELEASE.md#package-selection and
// #publish-gates-and-recovery state, the record tag grammar of @elmeragroup/internal's ADR 0009,
// and each package manifest's own fields.

it("acts on the public packages of a checkout and on no private one", () => {
  const root = checkout("private");
  expect(Effect.runSync(releasePackages(root))).toEqual([
    { checkoutRoot: root, packageDirectory: join(root, "packages/fuse"), packageName: FUSE },
  ]);
});

it("refuses a checkout with no public package", () => {
  const root = checkout("private", { fuse: { private: true } });
  expect(Effect.runSync(Effect.flip(releasePackages(root))).message).toBe(
    "No public workspace package to release"
  );
});

/** @param {string} directory */
function manifestIsPublic(directory) {
  return (
    asRecord(JSON.parse(readFileSync(join(repoRoot, directory, "package.json"), "utf8")), "manifest")
      .private !== true
  );
}

it("acts on this checkout's public renderers, as their own manifests mark them", () => {
  // fuse-effect turns public at its release step; the expectation follows its manifest either way.
  const expected = [
    ...(manifestIsPublic("packages/fuse-effect") ? [[FUSE_EFFECT, "packages/fuse-effect"]] : []),
    [FUSE, "packages/fuse"],
  ];
  const packages = Effect.runSync(releasePackages(repoRoot));
  expect(packages.map((each) => [each.packageName, each.packageDirectory])).toEqual(
    expected.map(([name, directory]) => [name, join(repoRoot, directory)])
  );
  for (const pkg of packages) expect(pkg.checkoutRoot).toBe(resolve(repoRoot));
});

it("can publish both renderers from this checkout: each has its gates, browser install and pack adapter", async () => {
  const workspace = Effect.runSync(readWorkspacePackages(repoRoot));
  for (const [name, directory] of [
    [FUSE, "packages/fuse"],
    [FUSE_EFFECT, "packages/fuse-effect"],
  ]) {
    const pkg = workspace.find((each) => each.name === name);
    expect(pkg?.directory).toBe(directory);
    if (pkg === undefined) continue;
    Effect.runSync(publishReadiness(repoRoot, pkg));
    // `pnpm release publish` loads each package's adapter through the same function.
    const adapter = await Effect.runPromise(
      loadPackAdapter({
        checkoutRoot: repoRoot,
        packageDirectory: join(repoRoot, directory),
        packageName: name,
      })
    );
    expect(adapter.pack).toBeTypeOf("function");
  }
});

it("gives every package with a release adapter a stable manifest version", () => {
  // Unit under test: the workspace's manifests. Oracle: the engine plans every canary through
  // Changesets across the whole workspace, which rejects every package's canary when a package a
  // shared changeset names has no version, so a releasable package must always hold a stable
  // x.y.z.
  const releasable = Effect.runSync(readWorkspacePackages(repoRoot)).filter((pkg) =>
    existsSync(join(repoRoot, pkg.directory, RELEASE_ADAPTER))
  );
  expect(releasable.length, "the workspace has a package with a release adapter").toBeGreaterThan(0);
  for (const pkg of releasable) {
    const manifest = asRecord(
      JSON.parse(readFileSync(join(repoRoot, pkg.directory, "package.json"), "utf8")),
      "manifest"
    );
    expect(manifest.version, `${pkg.name}'s version`).toMatch(
      /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/
    );
  }
});

it("resolves both packages of a checkout where both are public, fuse-effect's manifest path first", () => {
  const root = checkout("public");
  expect(Effect.runSync(releasePackages(root))).toEqual([
    { checkoutRoot: root, packageDirectory: join(root, "packages/fuse-effect"), packageName: FUSE_EFFECT },
    { checkoutRoot: root, packageDirectory: join(root, "packages/fuse"), packageName: FUSE },
  ]);
});

/**
 * Why `publishReadiness` refuses `name` in a throwaway checkout, or `ready`.
 * @param {string} name
 * @param {Parameters<typeof checkout>[1]} options
 */
function readiness(name, options) {
  const root = checkout("public", options);
  const pkg = Effect.runSync(readWorkspacePackages(root)).find((each) => each.name === name);
  if (pkg === undefined) throw new Error(`the checkout holds no ${name}`);
  const result = Effect.runSync(Effect.result(publishReadiness(root, pkg)));
  return result._tag === "Success" ? "ready" : result.failure.message;
}

it.each([
  {
    case: "fuse-effect lacks a publish gate",
    name: FUSE_EFFECT,
    options: { fuseEffect: { scripts: { "test:packed-consumer": "", "install:packed-browsers": "" } } },
    message: "It cannot release: it lacks the package:check script",
  },
  {
    case: "fuse lacks its browser install and its pack adapter",
    name: FUSE,
    options: { fuse: { scripts: { "package:check": "", "test:packed-consumer": "" }, adapter: false } },
    message: "It cannot release: it lacks the install:packed-browsers script and scripts/release-pack.ts",
  },
  {
    case: "fuse-effect's scripts are not a map",
    name: FUSE_EFFECT,
    options: { fuseEffect: { scripts: 5 } },
    message: "Its manifest's scripts are not a map of names to commands",
  },
])("refuses to publish a package without its own gates, browser install or pack adapter: $case", (row) => {
  expect(readiness(row.name, row.options)).toBe(row.message);
});

it("reads a malformed sibling's identity alone, so only its own attempt fails on its scripts", () => {
  const options = { fuseEffect: { scripts: 5 } };
  const root = checkout("public", options);
  expect(Effect.runSync(readWorkspacePackages(root))).toEqual([
    { name: FUSE_EFFECT, directory: "packages/fuse-effect", visibility: "public" },
    { name: FUSE, directory: "packages/fuse", visibility: "public" },
  ]);
  expect(readiness(FUSE, options)).toBe("ready");
});

/**
 * The package retry routes `tag` to in a throwaway checkout, or why it refuses.
 * @param {"public" | "private"} fuseEffect
 * @param {string} tag
 * @param {Parameters<typeof checkout>[1]} [options]
 */
function retried(fuseEffect, tag, options) {
  const root = checkout(fuseEffect, options);
  const result = Effect.runSync(Effect.result(resolveRetryPackage(root, tag)));
  return result._tag === "Success" ? result.success.packageName : result.failure.message;
}

it.each([
  { tag: "@elmeragroup/fuse@v0.1.2", fuseEffect: "private", expected: FUSE },
  { tag: `@elmeragroup/fuse@canary-${SHA}`, fuseEffect: "private", expected: FUSE },
  { tag: "@elmeragroup/fuse-effect@v0.1.0", fuseEffect: "public", expected: FUSE_EFFECT },
  { tag: `@elmeragroup/fuse-effect@canary-${SHA}`, fuseEffect: "public", expected: FUSE_EFFECT },
  { tag: "v0.1.2", fuseEffect: "public", expected: FUSE },
  { tag: `canary-${SHA}`, fuseEffect: "public", expected: FUSE },
])("routes a retry of $tag to its package", ({ tag, fuseEffect, expected }) => {
  expect(retried(fuseEffect, tag)).toBe(expected);
});

it("routes a retry to a public package that could not publish today, since a retry never packs", () => {
  expect(
    retried("public", "@elmeragroup/fuse-effect@v0.1.0", { fuseEffect: { scripts: 5, adapter: false } })
  ).toBe(FUSE_EFFECT);
});

it("routes a retry of fuse when its public sibling's manifest names no version, resolving only fuse", () => {
  // The engine cannot resolve a package whose manifest has no version; a retry reads only its own.
  expect(retried("public", "@elmeragroup/fuse@v0.1.2", { fuseEffect: { version: null } })).toBe(FUSE);
});

it.each([
  {
    tag: "@elmeragroup/fuse-effect@v0.1.0",
    message:
      "@elmeragroup/fuse-effect@v0.1.0 belongs to @elmeragroup/fuse-effect, which is not a public workspace package; " +
      "this checkout releases @elmeragroup/fuse",
  },
  {
    tag: `@acme/app@canary-${SHA}`,
    message: `@acme/app@canary-${SHA} belongs to @acme/app, which is not a public workspace package; this checkout releases @elmeragroup/fuse`,
  },
  {
    tag: "release-0.2.0",
    message:
      "release-0.2.0 is not a release record tag: expected <package>@v<version>, " +
      "<package>@canary-<full commit SHA>, v<version> or canary-<full commit SHA>",
  },
])("refuses to retry $tag before any network call", ({ tag, message }) => {
  expect(retried("private", tag)).toBe(message);
});
