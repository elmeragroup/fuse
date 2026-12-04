import * as Effect from "effect/Effect";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

import {
  loadPackAdapter,
  readWorkspacePackages,
  releasePackage,
  selectReleasePackage,
} from "../scripts/release-package.ts";
import { repoRoot } from "./repo-tree.mjs";

// Unit under test: the release CLI's package selection (scripts/release-package.ts). Oracle: the
// rule scripts/RELEASE.md#package-selection states, written out as literal workspaces below.

const FUSE = "@elmeragroup/fuse";
const FUSE_EFFECT = "@elmeragroup/fuse-effect";

/**
 * @param {string} name
 * @param {"public" | "private"} visibility
 * @param {{ scripts?: string[], hasReleaseAdapter?: boolean }} [manifest]
 */
function workspacePackage(name, visibility, manifest = {}) {
  return {
    name,
    directory: `packages/${name.replace("@elmeragroup/", "")}`,
    visibility,
    scripts: new Set(manifest.scripts ?? ["build", "package:check", "test:packed-consumer"]),
    hasReleaseAdapter: manifest.hasReleaseAdapter ?? true,
  };
}

/**
 * @param {ReturnType<typeof workspacePackage>[]} packages
 * @param {string[]} changesets
 */
function selected(packages, changesets) {
  return Effect.runSync(selectReleasePackage(packages, new Set(changesets))).name;
}

/**
 * @param {ReturnType<typeof workspacePackage>[]} packages
 * @param {string[]} changesets
 */
function failure(packages, changesets) {
  return Effect.runSync(Effect.flip(selectReleasePackage(packages, new Set(changesets)))).message;
}

const privateFuseEffect = workspacePackage(FUSE_EFFECT, "private", { scripts: [], hasReleaseAdapter: false });

it.each([
  { changesets: [] },
  { changesets: [FUSE] },
  { changesets: [FUSE, FUSE_EFFECT] },
  { changesets: [FUSE_EFFECT] },
])(
  "releases the one public package and skips private ones, with changesets for $changesets",
  ({ changesets }) => {
    expect(selected([workspacePackage(FUSE, "public"), privateFuseEffect], changesets)).toBe(FUSE);
  }
);

it("narrows two public packages to the one the changesets name", () => {
  const both = [workspacePackage(FUSE, "public"), workspacePackage(FUSE_EFFECT, "public")];
  expect(selected(both, [FUSE_EFFECT])).toBe(FUSE_EFFECT);
});

it.each([{ changesets: [] }, { changesets: [FUSE, FUSE_EFFECT] }])(
  "refuses two public packages that would release together, naming #1385, with changesets for $changesets",
  ({ changesets }) => {
    const both = [workspacePackage(FUSE, "public"), workspacePackage(FUSE_EFFECT, "public")];
    expect(failure(both, changesets)).toMatch(/\(@elmeragroup\/fuse, @elmeragroup\/fuse-effect\).*#1385/s);
  }
);

it("refuses a public package without its own publish gates or pack adapter", () => {
  expect(failure([workspacePackage(FUSE_EFFECT, "public", { scripts: ["test:packed-consumer"] })], [])).toBe(
    "@elmeragroup/fuse-effect cannot release: it lacks the package:check script"
  );
  expect(failure([workspacePackage(FUSE_EFFECT, "public", { hasReleaseAdapter: false })], [])).toBe(
    "@elmeragroup/fuse-effect cannot release: it lacks scripts/release-pack.ts"
  );
});

it("releases @elmeragroup/fuse from packages/fuse in this checkout, as the hard-coded release did", async () => {
  const pkg = Effect.runSync(releasePackage(repoRoot));
  expect(pkg).toEqual({
    checkoutRoot: resolve(repoRoot),
    packageDirectory: join(repoRoot, "packages/fuse"),
    packageName: FUSE,
  });
  // `pnpm release publish` loads the selected package's adapter through the same function.
  const adapter = await Effect.runPromise(loadPackAdapter(pkg));
  expect(adapter.pack).toBeTypeOf("function");
});

it("would release @elmeragroup/fuse-effect from this checkout once its manifest drops private", async () => {
  // The checkout's own manifests, scripts and adapters, with only fuse-effect's `"private": true`
  // dropped, as the release step that publishes it will do.
  const workspace = Effect.runSync(readWorkspacePackages(repoRoot)).map((each) =>
    each.name === FUSE_EFFECT ? { ...each, visibility: "public" } : each
  );
  const chosen = Effect.runSync(selectReleasePackage(workspace, new Set([FUSE_EFFECT])));
  expect(chosen.directory).toBe("packages/fuse-effect");
  const adapter = await Effect.runPromise(
    loadPackAdapter({
      checkoutRoot: repoRoot,
      packageDirectory: join(repoRoot, chosen.directory),
      packageName: FUSE_EFFECT,
    })
  );
  expect(adapter.pack).toBeTypeOf("function");
});
